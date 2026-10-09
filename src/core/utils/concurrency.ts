/**
 * Priority-based concurrency limiter to ensure top-down loading order
 */
export const MAX_CONCURRENT = 6; // allow more parallel metas to avoid stalls when a few hang

/** Compatible with native AbortSignal implementations without throwIfAborted(). */
export function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const error = new Error('Request aborted');
  error.name = 'AbortError';
  throw error;
}

interface QueueEntry {
  resolve: () => void;
  reject: (error: Error) => void;
  cleanup: () => void;
}

export class QueueCapacityError extends Error {
  constructor() { super('Request queue is full'); this.name = 'QueueCapacityError'; }
}

export class PriorityLimiter {
  private active = 0;
  private hi: QueueEntry[] = [];
  private lo: QueueEntry[] = [];

  constructor(private readonly concurrency = MAX_CONCURRENT, private readonly maxPending = 2048) {
    if (!Number.isInteger(concurrency) || concurrency < 1 || !Number.isInteger(maxPending) || maxPending < 0) {
      throw new RangeError('Invalid queue capacity');
    }
  }

  getStats() { return { active: this.active, pending: this.hi.length + this.lo.length }; }

  private release() {
    this.active--;
    const next = this.hi.shift() ?? this.lo.shift();
    if (next) {
      next.cleanup();
      this.active++;
      next.resolve();
    }
  }

  private acquire(priority: 'high' | 'low', signal?: AbortSignal): Promise<void> {
    throwIfAborted(signal);
    if (this.active < this.concurrency) { this.active++; return Promise.resolve(); }
    if (this.hi.length + this.lo.length >= this.maxPending) throw new QueueCapacityError();
    return new Promise<void>((resolve, reject) => {
      const queue = priority === 'high' ? this.hi : this.lo;
      const onAbort = () => {
        const index = queue.indexOf(entry);
        if (index < 0) return;
        queue.splice(index, 1);
        entry.cleanup();
        const error = new Error('Request aborted'); error.name = 'AbortError';
        reject(error);
      };
      const entry: QueueEntry = {
        resolve, reject,
        cleanup: () => signal?.removeEventListener('abort', onAbort),
      };
      queue.push(entry);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  async run<T>(task: () => Promise<T>, priority: 'high' | 'low', signal?: AbortSignal): Promise<T> {
    await this.acquire(priority, signal);
    try { throwIfAborted(signal); return await task(); }
    finally { this.release(); }
  }
}

/**
 * Create an AbortSignal that aborts either when external signal aborts or when timeout fires
 */
export function mergedAbortWithTimeout(ms: number, external?: AbortSignal | undefined) {
  const controller = new AbortController();
  const onAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort('timeout'), ms);
  const cleanup = () => {
    clearTimeout(timer);
    if (external) external.removeEventListener('abort', onAbort);
  };
  return { signal: controller.signal, cleanup, abort: () => controller.abort() };
}
