import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useChannelHeads } from '@/features/inbox/hooks/useChannelHeads';

jest.mock('@/core/state/session', () => ({ useSession: jest.fn() }));
jest.mock('@/core/state/profileCache', () => ({ upsertProfileCache: jest.fn() }));
jest.mock('@/core/state/latestCache', () => ({
  loadLatestHeads: jest.fn(async () => new Map()), saveLatestHeads: jest.fn(async () => {}),
}));
import { useSession } from '@/core/state/session';

const mockSession = jest.mocked(useSession);
const head = (did: string) => ({ post: { uri: `at://${did}/app.bsky.feed.post/1`, cid: did,
  author: { did, handle: 'author.test' }, record: { text: 'update' }, indexedAt: '2026-10-09T12:00:00Z' } });
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 20)); };

describe('useChannelHeads', () => {
  let renderer: ReactTestRenderer;
  let client: QueryClient;
  let state: ReturnType<typeof useChannelHeads>;
  let session: { session: { did: string }; agent: { getFollows: jest.Mock; getAuthorFeed: jest.Mock } };
  function Probe() { state = useChannelHeads(); return null; }
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    session = { session: { did: 'did:plc:owner' }, agent: {
      getFollows: jest.fn(async () => ({ data: { follows: [{ did: 'did:plc:one' }, { did: 'did:plc:two' }] } })),
      getAuthorFeed: jest.fn(async ({ actor }: { actor: string }) => ({ data: { feed: [head(actor)] } })),
    } };
    mockSession.mockImplementation(() => session as unknown as ReturnType<typeof useSession>);
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    client.clear();
  });
  async function mount() {
    await act(async () => { renderer = create(<QueryClientProvider client={client}><Probe /></QueryClientProvider>); });
    for (let i = 0; i < 4; i++) await act(flush);
  }

  it('reuses fresh profile caches across aggregate refreshes', async () => {
    await mount();
    expect(state.posts).toHaveLength(2);
    expect(session.agent.getAuthorFeed).toHaveBeenCalledTimes(2);
    await act(async () => { await client.invalidateQueries({ queryKey: ['channel', 'heads'] }); });
    expect(session.agent.getAuthorFeed).toHaveBeenCalledTimes(2);
  });

  it('warms profile caches from timeline updates without replacing newer heads', async () => {
    await mount();
    const newer = head('did:plc:one'); newer.post.indexedAt = '2026-10-09T13:00:00Z';
    newer.post.uri = 'at://did:plc:one/app.bsky.feed.post/2';
    await act(async () => { state.mergeTimelinePage([newer]); state.mergeTimelinePage([head('did:plc:one')]); });
    expect(state.posts.find(item => item.post.author.did === 'did:plc:one')?.post.uri).toBe(newer.post.uri);
    expect(client.getQueryData<{ post: { uri: string } }>(['channel', 'head', 'did:plc:owner', 'did:plc:one'])?.post.uri).toBe(newer.post.uri);
    await act(async () => { await client.invalidateQueries({ queryKey: ['channel', 'heads'] }); });
    expect(session.agent.getAuthorFeed).toHaveBeenCalledTimes(2);
  });

  it('preserves successful channels and exposes partial upstream failures', async () => {
    session.agent.getAuthorFeed.mockImplementation(async ({ actor }: { actor: string }) => {
      if (actor === 'did:plc:two') throw new Error('offline');
      return { data: { feed: [head(actor)] } };
    });
    await mount();
    expect(state.posts).toHaveLength(1);
    expect(state.error).toBeInstanceOf(Error);
    expect(state.followedDids.size).toBe(2);
  });

  it('does not expose the previous account heads when the owner changes', async () => {
    await mount();
    session = { ...session, session: { did: 'did:plc:new-owner' }, agent: {
      getFollows: jest.fn((_params: unknown, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      })), getAuthorFeed: jest.fn(),
    } };
    await act(async () => { renderer.update(<QueryClientProvider client={client}><Probe /></QueryClientProvider>); });
    expect(state.posts).toHaveLength(0);
    expect(session.agent.getAuthorFeed).not.toHaveBeenCalled();
  });
});
