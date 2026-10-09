import { MAX_CONCURRENT, PriorityLimiter } from '@/core/utils/concurrency';

const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('PriorityLimiter', () => {
  it('completes a large queue without exceeding concurrency', async () => {
    const limiter = new PriorityLimiter();
    let active = 0;
    let peak = 0;
    const results = await Promise.all(Array.from({ length: 1000 }, (_, index) => limiter.run(async () => {
      active++;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active--;
      return index;
    }, 'low')));
    expect(results).toHaveLength(1000);
    expect(peak).toBeLessThanOrEqual(MAX_CONCURRENT);
    expect(active).toBe(0);
  });

  it('releases capacity after failures and starts high priority work first', async () => {
    const limiter = new PriorityLimiter();
    const release: Array<() => void> = [];
    const blockers = Array.from({ length: MAX_CONCURRENT }, () => limiter.run(
      () => new Promise<void>(resolve => release.push(resolve)), 'low'));
    await flush();
    const order: string[] = [];
    const low = limiter.run(async () => { order.push('low'); }, 'low');
    const high = limiter.run(async () => { order.push('high'); throw new Error('upstream'); }, 'high');
    const rejected = expect(high).rejects.toThrow('upstream');
    release[0]();
    await rejected;
    await low;
    release.slice(1).forEach(resolve => resolve());
    await Promise.all(blockers);
    expect(order).toEqual(['high', 'low']);
    await expect(limiter.run(async () => 'recovered', 'low')).resolves.toBe('recovered');
  });
  it('rejects overflow and removes cancelled queued tasks immediately', async () => {
    const limiter = new PriorityLimiter(1, 1);
    let release: () => void = () => {};
    const running = limiter.run(() => new Promise<void>(resolve => { release = resolve; }), 'low');
    await flush();
    const controller = new AbortController();
    const task = jest.fn(async () => {});
    const waiting = limiter.run(task, 'low', controller.signal);
    const rejection = expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
    await expect(limiter.run(task, 'low')).rejects.toMatchObject({ name: 'QueueCapacityError' });
    controller.abort(); await rejection;
    expect(limiter.getStats().pending).toBe(0);
    release(); await running;
    expect(task).not.toHaveBeenCalled();
    expect(limiter.getStats().active).toBe(0);
  });

});
