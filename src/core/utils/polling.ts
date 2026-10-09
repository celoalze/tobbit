export interface PollingOptions {
  intervalMs: number;
  maxBackoffMs?: number;
  jitterRatio?: number;
  immediate?: boolean;
  random?: () => number;
  onError?: (error: unknown) => void;
  state?: PollingState;
}

export interface PollingState { failures: number; retryAt: number }

/** Honor upstream Retry-After without shortening a server-requested cooldown. */
export function retryAfterMs(error: unknown, now = Date.now()): number {
  if (!error || typeof error !== 'object') return 0;
  const headers = (error as { headers?: Record<string, unknown> }).headers;
  const value = headers?.['retry-after'] ?? headers?.['Retry-After'];
  if (typeof value !== 'string' && typeof value !== 'number') return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(String(value));
  return Number.isFinite(date) ? Math.max(0, date - now) : 0;
}

/** One request at a time; schedules after settlement, never accumulates ticks. */
export function startPolling(task: (signal: AbortSignal) => Promise<void>, options: PollingOptions) {
  if (!Number.isFinite(options.intervalMs) || options.intervalMs <= 0) {
    throw new RangeError('Polling interval must be positive and finite');
  }
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  let inFlight: Promise<void> | undefined;
  const state = options.state ?? { failures: 0, retryAt: 0 };
  const random = options.random ?? Math.random;
  const jitter = (delay: number) => delay + delay * (options.jitterRatio ?? 0.1) * random();

  const schedule = (delay: number) => {
    if (stopped) return;
    timer = setTimeout(() => { timer = undefined; void trigger(); }, Math.min(2147483647, jitter(delay)));
  };
  const trigger = (): Promise<void> => {
    if (stopped) return Promise.resolve();
    if (inFlight) return inFlight;
    if (state.retryAt > Date.now()) {
      if (timer !== undefined) clearTimeout(timer);
      schedule(state.retryAt - Date.now());
      return Promise.resolve();
    }
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    controller = new AbortController();
    const signal = controller.signal;
    // Defer task execution so synchronously throwing tasks also release capacity.
    inFlight = Promise.resolve().then(() => { if (!signal.aborted) return task(signal); }).then(() => {
      if (stopped) return 0;
      state.failures = 0;
      state.retryAt = 0;
      return options.intervalMs;
    }, error => {
      if (stopped) return 0;
      state.failures++;
      // Observability callbacks must not break settlement or freeze the worker.
      try { options.onError?.(error); } catch { /* continue retry scheduling */ }
      const exponential = options.intervalMs * 2 ** Math.min(state.failures, 10);
      const delay = Math.max(retryAfterMs(error), Math.min(exponential, options.maxBackoffMs ?? 120000));
      state.retryAt = Date.now() + delay;
      return delay;
    }).then(delay => {
      inFlight = undefined;
      controller = undefined;
      schedule(delay);
    });
    return inFlight;
  };
  schedule(options.immediate === false ? options.intervalMs : 0);
  return {
    trigger,
    stop: () => {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      controller?.abort();
    },
  };
}
