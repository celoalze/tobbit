import { retryAfterMs, startPolling } from '@/core/utils/polling';

describe('polling lifecycle', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts immediately and never overlaps a slow request', async () => {
    let resolve: () => void = () => {};
    const task = jest.fn(() => new Promise<void>(done => { resolve = done; }));
    const worker = startPolling(task, { intervalMs: 1000, jitterRatio: 0 });
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(10000);
    void worker.trigger();
    expect(task).toHaveBeenCalledTimes(1);
    resolve();
    await jest.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
    worker.stop();
    resolve();
  });

  it('backs off on errors, honors Retry-After and resets after success', async () => {
    const task = jest.fn().mockRejectedValueOnce({ headers: { 'retry-after': '20' } }).mockResolvedValue(undefined);
    const worker = startPolling(task, { intervalMs: 1000, maxBackoffMs: 5000, jitterRatio: 0 });
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(19999);
    expect(task).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(3);
    worker.stop();
  });

  it('stops idempotently, aborts in-flight work and never retries after cleanup', async () => {
    let signal: AbortSignal | undefined;
    const task = jest.fn((value: AbortSignal) => new Promise<void>((_resolve, reject) => {
      signal = value;
      value.addEventListener('abort', () => reject(new Error('stopped')));
    }));
    const worker = startPolling(task, { intervalMs: 1000 });
    await jest.advanceTimersByTimeAsync(0);
    worker.stop(); worker.stop();
    await worker.trigger();
    await jest.advanceTimersByTimeAsync(60000);
    expect(signal?.aborted).toBe(true);
    expect(task).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('handles synchronous errors and applies positive jitter', async () => {
    const task = jest.fn(() => { throw new Error('sync'); });
    const worker = startPolling(task, { intervalMs: 1000, jitterRatio: 0.1, random: () => 1 });
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(2199);
    expect(task).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledTimes(2);
    worker.stop();
  });

  it('continues retrying when an error observer throws', async () => {
    const task = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const worker = startPolling(task, { intervalMs: 1000, jitterRatio: 0, onError: () => { throw new Error('observer'); } });
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(2000);
    expect(task).toHaveBeenCalledTimes(2);
    worker.stop();
  });

  it('parses Retry-After dates and rejects invalid values', () => {
    expect(retryAfterMs({ headers: { 'Retry-After': 'Thu, 01 Jan 1970 00:00:10 GMT' } }, 0)).toBe(10000);
    expect(retryAfterMs({ headers: { 'retry-after': 'invalid' } })).toBe(0);
    expect(retryAfterMs(null)).toBe(0);
  });
  it('preserves cooldown across worker restarts and manual triggers', async () => {
    const state = { failures: 0, retryAt: 0 };
    const task = jest.fn().mockRejectedValueOnce({ headers: { 'retry-after': '30' } }).mockResolvedValue(undefined);
    const first = startPolling(task, { intervalMs: 1000, jitterRatio: 0, state });
    await jest.advanceTimersByTimeAsync(0); first.stop();
    const second = startPolling(task, { intervalMs: 1000, jitterRatio: 0, state });
    await second.trigger();
    await jest.advanceTimersByTimeAsync(29999);
    expect(task).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledTimes(2);
    second.stop();
  });

});
