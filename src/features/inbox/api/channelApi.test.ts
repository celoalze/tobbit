import type { BskyAgent } from '@atproto/api';
import { fetchChannelHead, fetchFollowsDids } from '@/features/inbox/api/channelApi';

jest.mock('@/core/state/profileCache', () => ({ upsertProfileCache: jest.fn() }));

const did = 'did:plc:author';
const post = (embed?: { $type: string }) => ({ post: {
  uri: `at://${did}/app.bsky.feed.post/${embed?.$type ?? 'original'}`, cid: embed?.$type ?? 'original',
  author: { did, handle: 'author.test' }, record: { text: 'update', embed }, embed,
  indexedAt: '2026-10-09T12:00:00Z',
} });

describe('channel API', () => {
  it('finds an original update behind quotes, without including pinned posts', async () => {
    const original = post();
    const getAuthorFeed = jest.fn()
      .mockResolvedValueOnce({ data: { feed: [post({ $type: 'app.bsky.embed.record#view' })], cursor: 'next' } })
      .mockResolvedValueOnce({ data: { feed: [original] } });
    const agent = { getAuthorFeed } as unknown as BskyAgent;
    await expect(fetchChannelHead(agent, did)).resolves.toEqual(original);
    expect(getAuthorFeed).toHaveBeenCalledTimes(2);
    expect(getAuthorFeed.mock.calls[0][0].includePins).toBe(false);
  });

  it('bounds scanning and propagates network failures instead of reporting empty channels', async () => {
    const getAuthorFeed = jest.fn().mockImplementation(async (params: { cursor?: string }) =>
      ({ data: { feed: [], cursor: `${params.cursor ?? ''}next` } }));
    const agent = { getAuthorFeed } as unknown as BskyAgent;
    await expect(fetchChannelHead(agent, did)).resolves.toBeNull();
    expect(getAuthorFeed).toHaveBeenCalledTimes(3);
    getAuthorFeed.mockRejectedValueOnce(new Error('offline'));
    await expect(fetchChannelHead(agent, did)).rejects.toThrow('offline');
  });

  it('loads more than 500 follows', async () => {
    const getFollows = jest.fn().mockImplementation(async (params: { cursor?: string }) => {
      const page = Number(params.cursor ?? 0);
      return { data: { follows: Array.from({ length: 100 }, (_, i) => ({ did: `did:plc:${page * 100 + i}` })),
        cursor: page < 5 ? String(page + 1) : undefined } };
    });
    await expect(fetchFollowsDids({ getFollows } as unknown as BskyAgent, did)).resolves.toHaveLength(600);
  });

  it('does not start network work after cancellation', async () => {
    const controller = new AbortController();
    controller.abort();
    const getAuthorFeed = jest.fn();
    await expect(fetchChannelHead({ getAuthorFeed } as unknown as BskyAgent, did, controller.signal)).rejects.toThrow();
    expect(getAuthorFeed).not.toHaveBeenCalled();
  });
});
