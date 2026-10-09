import { createRedisRestStore } from '@/core/api/server/redisRestStore';

describe('shared cache transport', () => {
  const original = global.fetch;
  const request = jest.fn();
  beforeEach(() => { request.mockReset(); global.fetch = request; });
  afterEach(() => { global.fetch = original; jest.useRealTimers(); });
  it('uses server credentials, JSON commands and expiring writes', async () => {
    const store = createRedisRestStore('https://cache.example.test', 'server-secret');
    request.mockResolvedValue({ ok: true, json: async () => ({ result: 'cached' }) });
    await expect(store?.get('hashed-key')).resolves.toBe('cached');
    await store?.set('hashed-key', 'payload', 10000);
    expect(request.mock.calls[1][1].body).toBe(JSON.stringify(['SET', 'hashed-key', 'payload', 'PX', 10000]));
    expect(request.mock.calls[0][1].redirect).toBe('error');
    expect(createRedisRestStore(undefined, undefined)).toBeUndefined();
    expect(() => createRedisRestStore('http://cache.test', 'secret')).toThrow();
  });
  it('aborts cache requests after its small latency budget', async () => {
    jest.useFakeTimers();
    request.mockImplementation((_url: string, opts: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      opts.signal.addEventListener('abort', () => reject(new Error('deadline')));
    }));
    const store = createRedisRestStore('https://cache.test', 'secret');
    const pending = expect(store?.get('key')).rejects.toThrow('deadline');
    await jest.advanceTimersByTimeAsync(200); await pending;
    expect(jest.getTimerCount()).toBe(0);
  });
});
