import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMessagesSync } from '@/features/messages/hooks/useMessagesSync';
import { useSession } from '@/core/state/session';
import { useAppForeground } from '@/core/hooks/useAppForeground';
import { chatApi } from '@/features/messages/api/chatApi';
import { applyMessageLogs } from '@/features/messages/utils/applyMessageLogs';

jest.mock('@/core/state/session', () => ({ useSession: jest.fn() }));
jest.mock('@/core/hooks/useAppForeground', () => ({ useAppForeground: jest.fn() }));
jest.mock('@/features/messages/api/chatApi', () => ({ chatApi: { getLog: jest.fn() } }));
jest.mock('@/features/messages/utils/applyMessageLogs', () => ({ applyMessageLogs: jest.fn() }));
jest.mock('expo-router', () => ({ usePathname: () => '/inbox' }));

const getLog = jest.mocked(chatApi.getLog);
const foreground = jest.mocked(useAppForeground);
const sessionHook = jest.mocked(useSession);

describe('useMessagesSync lifecycle', () => {
  let renderer: ReactTestRenderer;
  let client: QueryClient;
  let owner: string;
  const agent = {};
  function Probe() { useMessagesSync(); return null; }
  const element = () => <QueryClientProvider client={client}><Probe /></QueryClientProvider>;
  const advance = async (ms: number) => { await act(async () => { await jest.advanceTimersByTimeAsync(ms); }); };
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    owner = 'did:plc:owner';
    client = new QueryClient();
    foreground.mockReturnValue(true);
    sessionHook.mockImplementation(() => ({ agent, session: { did: owner } } as unknown as ReturnType<typeof useSession>));
    getLog.mockReset();
    getLog.mockResolvedValue({ cursor: 'server-cursor', logs: [] });
    jest.mocked(applyMessageLogs).mockClear();
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    client.clear();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  async function mount() { await act(async () => { renderer = create(element()); }); await advance(0); }

  it('starts delta polling after initial cursor without waiting for another render', async () => {
    await mount();
    expect(getLog).toHaveBeenCalledTimes(1);
    await advance(15000);
    expect(getLog).toHaveBeenCalledTimes(2);
    expect(getLog.mock.calls[1][1]).toEqual({ cursor: 'server-cursor' });
    expect(applyMessageLogs).toHaveBeenCalledTimes(1);
  });

  it('pauses when hidden and resumes with the saved cursor', async () => {
    await mount();
    foreground.mockReturnValue(false);
    await act(async () => renderer.update(element()));
    await advance(60000);
    expect(getLog).toHaveBeenCalledTimes(1);
    foreground.mockReturnValue(true);
    await act(async () => renderer.update(element()));
    await advance(0);
    expect(getLog.mock.calls[1][1]).toEqual({ cursor: 'server-cursor' });
  });

  it('drops late responses from a previous account and resets its cursor', async () => {
    await mount();
    let resolve: (value: Awaited<ReturnType<typeof chatApi.getLog>>) => void = () => {};
    getLog.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await advance(15000);
    const oldSignal = getLog.mock.calls[1][2];
    owner = 'did:plc:other';
    await act(async () => renderer.update(element()));
    expect(oldSignal?.aborted).toBe(true);
    await advance(0);
    expect(getLog.mock.calls[2][1]).toEqual({ cursor: undefined });
    await act(async () => { resolve({ cursor: 'obsolete', logs: [] }); });
    expect(applyMessageLogs).not.toHaveBeenCalled();
    await advance(15000);
    expect(getLog.mock.calls[3][1]).toEqual({ cursor: 'server-cursor' });
  });

  it('retries bootstrap after an error instead of leaving sync disabled', async () => {
    getLog.mockRejectedValueOnce(new Error('offline'));
    await mount();
    await advance(29999);
    expect(getLog).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(getLog).toHaveBeenCalledTimes(2);
    await advance(15000);
    expect(getLog.mock.calls[2][1]).toEqual({ cursor: 'server-cursor' });
  });
  it('advances through consumed revisions even when the response cursor points ahead', async () => {
    getLog.mockResolvedValueOnce({ cursor: 'a', logs: [] })
      .mockResolvedValueOnce({ cursor: 'z', logs: [{ $type: 'chat.bsky.convo.defs#logBeginConvo', rev: 'b', convoId: 'one' }] });
    await mount();
    await advance(15000);
    await advance(15000);
    expect(getLog.mock.calls[2][1]).toEqual({ cursor: 'b' });
    expect(jest.mocked(applyMessageLogs).mock.calls[0][1]).toHaveLength(1);
  });

});
