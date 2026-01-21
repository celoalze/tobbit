/**
 * Priority-based concurrency limiter to ensure top-down loading order
 */
export const MAX_CONCURRENT = 6; // allow more parallel metas to avoid stalls when a few hang

export class PriorityLimiter {
  private active = 0;
  private hi: Array<() => void> = [];
  private lo: Array<() => void> = [];

  private tryStart(resolve?: () => void) {
    if (this.active < MAX_CONCURRENT) {
      this.active += 1;
      resolve?.();
      return true;
    }
    return false;
  }

  private dequeue() {
    const next = this.hi.shift() || this.lo.shift();
    if (next) {
      this.tryStart(next);
    } else {
      this.active = Math.max(0, this.active - 1);
    }
  }

  private acquire(priority: 'high' | 'low') {
    if (this.tryStart()) return Promise.resolve();
    return new Promise<void>((resolve) => {
      if (priority === 'high') this.hi.push(resolve);
      else this.lo.push(resolve);
    });
  }

  async run<T>(task: () => Promise<T>, priority: 'high' | 'low') {
    await this.acquire(priority);
    try {
      return await task();
    } finally {
      this.dequeue();
    }
  }
}

/**
 * Create an AbortSignal that aborts either when external signal aborts or when timeout fires
 */
export function mergedAbortWithTimeout(ms: number, external?: AbortSignal | undefined) {
  const controller = new AbortController();
  const onAbort = () => controller.abort((external as any)?.reason);
  if (external) {
    if (external.aborted) controller.abort((external as any)?.reason);
    else external.addEventListener('abort', onAbort, { once: true } as any);
  }
  const timer = setTimeout(() => controller.abort('timeout'), ms);
  const cleanup = () => {
    clearTimeout(timer);
    if (external) external.removeEventListener('abort', onAbort as any);
  };
  return { signal: controller.signal, cleanup };
}
