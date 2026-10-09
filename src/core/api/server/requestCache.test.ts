import { RequestCache, BackendBusyError, type SharedCacheStore } from '@/core/api/server/requestCache';
const validate = (value: unknown): value is { count: number } => !!value && typeof value === 'object' && 'count' in value && typeof value.count === 'number';

describe('bounded backend cache', () => {
  it('coalesces a concurrent burst, expires entries and releases failed flights', async () => {
    jest.useFakeTimers();
    const cache = new RequestCache({ ttlMs: 1000, validate });
    const load = jest.fn(async () => ({ count: 1 }));
    const results = await Promise.all(Array.from({ length: 1000 }, () => cache.get('same', load)));
    expect(load).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(1000);
    expect(cache.getStats().coalesced).toBe(999);
    await cache.get('same', load);
    expect(load).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1000);
    await cache.get('same', load);
    expect(load).toHaveBeenCalledTimes(2);
    await expect(cache.get('failure', async () => { throw new Error('failed'); })).rejects.toThrow('failed');
    expect(cache.getStats().pending).toBe(0);
    jest.useRealTimers();
  });
  it('bounds pending work and evicts old entries', async () => {
    const cache = new RequestCache({ ttlMs: 1000, validate, maxEntries: 2, maxPending: 1 });
    let done: (value: { count: number }) => void = () => {};
    const waiting = cache.get('pending', () => new Promise(resolve => { done = resolve; }));
    await Promise.resolve();
    await expect(cache.get('overflow', async () => ({ count: 2 }))).rejects.toBeInstanceOf(BackendBusyError);
    done({ count: 0 }); await waiting;
    await cache.get('one', async () => ({ count: 1 }));
    await cache.get('two', async () => ({ count: 2 }));
    expect(cache.getStats().entries).toBe(2);
  });
  it('shares successful responses across instances without caching partial results', async () => {
    const entries = new Map<string, string>();
    const shared: SharedCacheStore = { get: async key => entries.get(key) ?? null, set: async (key, value) => { entries.set(key, value); } };
    const first = new RequestCache({ ttlMs: 1000, validate, shared });
    await first.get('key', async () => ({ count: 1 }));
    const second = new RequestCache({ ttlMs: 1000, validate, shared });
    const load = jest.fn(async () => ({ count: 2 }));
    expect((await second.get('key', load)).source).toBe('shared');
    expect(load).not.toHaveBeenCalled();
    const partial = new RequestCache({ ttlMs: 1000, validate, shouldCache: () => false });
    await partial.get('partial', load); await partial.get('partial', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('falls back when shared storage fails or contains invalid data', async () => {
    const shared = { get: jest.fn().mockResolvedValue('invalid json'), set: jest.fn().mockRejectedValue(new Error('offline')) };
    const cache = new RequestCache({ ttlMs: 1000, validate, shared });
    await expect(cache.get('key', async () => ({ count: 1 }))).resolves.toEqual({ source: 'upstream', value: { count: 1 } });
  });
});
