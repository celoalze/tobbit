import { createInboxHandler } from '../api/inbox';
let handler = createInboxHandler().handler;

type Request = Parameters<typeof handler>[0];
type Response = Parameters<typeof handler>[1];
const invoke = async (body: unknown) => {
  const json = jest.fn();
  const res = { status: jest.fn().mockReturnThis(), setHeader: jest.fn(), json };
  const req = { method: 'POST', body, headers: { authorization: 'Bearer test-token' } };
  await handler(req as unknown as Request, res as unknown as Response);
  return res;
};
const body = { pdsUrl: 'https://bsky.social' };
const item = (did: string, type?: string, repost = false) => ({ post: {
  uri: `at://${did}/app.bsky.feed.post/1`, author: { did }, record: {},
  ...(type ? { embed: { $type: type } } : {}),
}, ...(repost ? { reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: { did: 'did:plc:reposter' } } } : {}) });

describe('inbox handler resilience', () => {
  const originalFetch = global.fetch;
  const fetchMock = jest.fn();
  beforeEach(() => { handler = createInboxHandler().handler; fetchMock.mockReset(); global.fetch = fetchMock; });
  afterEach(() => { global.fetch = originalFetch; jest.useRealTimers(); });

  it('rejects malformed JSON and invalid limits before fetching', async () => {
    expect((await invoke('{')).status).toHaveBeenCalledWith(400);
    expect((await invoke({ ...body, targetUnique: 'invalid' })).status).toHaveBeenCalledWith(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('excludes reposts and quotes and includes galleries, deduplicated by profile', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ feed: [
      item('did:plc:quote', 'app.bsky.embed.record#view'), item('did:plc:repost', undefined, true),
      item('did:plc:gallery', 'app.bsky.embed.gallery#view'), item('did:plc:gallery'),
    ] }) });
    const result = await invoke(body);
    expect(result.json).toHaveBeenCalledWith(expect.objectContaining({ unique: 1,
      feed: [item('did:plc:gallery', 'app.bsky.embed.gallery#view')] }));
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });

  it('aborts hung upstream requests within the request budget', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation((_url: string, opts: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      opts.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    const pending = invoke(body);
    await jest.advanceTimersByTimeAsync(2000);
    const result = await pending;
    expect(result.status).toHaveBeenCalledWith(504);
  });

  it('returns partial heads with the last successful cursor after timeout', async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ feed: [item('did:plc:one')], cursor: 'retry-here' }) });
    fetchMock.mockImplementation((_url: string, opts: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      opts.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    const pending = invoke(body);
    await jest.advanceTimersByTimeAsync(2000);
    const result = await pending;
    expect(result.status).toHaveBeenCalledWith(200);
    expect(result.json).toHaveBeenCalledWith(expect.objectContaining({ unique: 1, cursor: 'retry-here' }));
  });
  it('coalesces identical requests but isolates different authorization contexts', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ feed: [item('did:plc:one')] }) });
    await Promise.all(Array.from({ length: 100 }, () => invoke(body)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const json = jest.fn();
    const res = { status: jest.fn().mockReturnThis(), setHeader: jest.fn(), json };
    await handler({ method: 'POST', body, headers: { authorization: 'Bearer other-session' } }, res);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.setHeader).toHaveBeenCalledWith('X-Tobbit-Upstream-Calls', '1');
  });
  it('does not cache a page when its deadline elapses between pages', async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValue({ ok: true, json: async () => {
      jest.setSystemTime(Date.now() + 2001);
      return { feed: [item('did:plc:one')], cursor: 'next-page' };
    } });
    const result = await invoke(body);
    expect(result.json).toHaveBeenCalledWith(expect.objectContaining({ partial: true, cursor: 'next-page' }));
    await invoke(body);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('propagates Retry-After and suppresses repeated upstream calls within cooldown', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 429, headers: { get: () => '30' } });
    const first = await invoke(body);
    const second = await invoke(body);
    expect(first.status).toHaveBeenCalledWith(429);
    expect(second.status).toHaveBeenCalledWith(429);
    expect(second.setHeader).toHaveBeenCalledWith('Retry-After', '30');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

});
