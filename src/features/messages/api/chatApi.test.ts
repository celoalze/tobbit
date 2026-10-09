import type { BskyAgent } from '@atproto/api';
import { chatApi } from '@/features/messages/api/chatApi';

jest.mock('@/core/config', () => ({ DM_SERVICE_HEADERS: { 'atproto-proxy': 'test-chat' } }));

describe('chat log request lifecycle', () => {
  const getLog = jest.fn();
  const agent = { chat: { bsky: { convo: { getLog } } } } as unknown as BskyAgent;
  beforeEach(() => { jest.useFakeTimers(); getLog.mockReset(); });
  afterEach(() => jest.useRealTimers());
  it('passes the signal, cursor and proxy headers and cleans up the timeout', async () => {
    getLog.mockResolvedValue({ data: { cursor: 'next', logs: [] } });
    await expect(chatApi.getLog(agent, { cursor: 'previous' })).resolves.toEqual({ cursor: 'next', logs: [] });
    expect(getLog.mock.calls[0][0]).toEqual({ cursor: 'previous' });
    expect(getLog.mock.calls[0][1].headers).toEqual({ 'atproto-proxy': 'test-chat' });
    expect(jest.getTimerCount()).toBe(0);
  });
  it('aborts after ten seconds and releases the timeout', async () => {
    getLog.mockImplementation((_params: unknown, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('timeout')));
    }));
    const pending = expect(chatApi.getLog(agent)).rejects.toThrow('timeout');
    await jest.advanceTimersByTimeAsync(10000);
    await pending;
    expect(jest.getTimerCount()).toBe(0);
  });
});
