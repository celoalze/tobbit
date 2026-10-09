import type { AppBskyFeedDefs } from '@atproto/api';
import { saveLatestHeads, loadLatestHeads } from '@/core/state/latestCache';
import { StorageService } from '@/core/services/StorageService';

jest.mock('@/core/services/StorageService', () => ({ StorageService: { general: { getItem: jest.fn(), setItem: jest.fn() } } }));
const post = (did: string, index = 0) => ({ post: { uri: `at://${did}/app.bsky.feed.post/${index}`, cid: 'cid',
  author: { did, handle: 'creator.test' }, record: { text: 'update' }, indexedAt: new Date(index * 1000).toISOString() } }) as AppBskyFeedDefs.FeedViewPost;

describe('bounded head persistence', () => {
  beforeEach(() => jest.clearAllMocks());
  it('writes at most 250 latest original updates with an account-scoped key', async () => {
    await saveLatestHeads('did:plc:owner', new Map(Array.from({ length: 400 }, (_, i) => [`did:${i}`, post(`did:${i}`, i)])));
    const [key, raw] = jest.mocked(StorageService.general.setItem).mock.calls[0];
    expect(key).toBe('tobbit_latest_v2:did:plc:owner');
    const values = JSON.parse(raw) as { authorDid: string }[];
    expect(values).toHaveLength(250);
    expect(values[0].authorDid).toBe('did:399');
  });
  it('rejects corrupt snapshots and oversized storage without breaking startup', async () => {
    jest.mocked(StorageService.general.getItem).mockResolvedValueOnce('{')
      .mockResolvedValueOnce('x'.repeat(1000001))
      .mockResolvedValueOnce(JSON.stringify([{ snapshot: { post: { author: { did: 'bad' } } } }, { snapshot: post('did:good') }]));
    expect((await loadLatestHeads('did:owner')).size).toBe(0);
    expect((await loadLatestHeads('did:owner')).size).toBe(0);
    expect((await loadLatestHeads('did:owner')).size).toBe(1);
  });
  it('does not persist anonymous or quote data', async () => {
    await saveLatestHeads('', new Map([['did:a', post('did:a')]]));
    expect(StorageService.general.setItem).not.toHaveBeenCalled();
    const quote = post('did:a'); quote.post.embed = { $type: 'app.bsky.embed.record#view' } as AppBskyFeedDefs.PostView['embed'];
    await saveLatestHeads('did:owner', new Map([['did:a', quote]]));
    expect(jest.mocked(StorageService.general.setItem).mock.calls[0][1]).toBe('[]');
  });
});
