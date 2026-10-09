import type { AppBskyFeedDefs } from '@atproto/api';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';

function item(embed?: { $type: string }, repost = false): AppBskyFeedDefs.FeedViewPost {
  return {
    post: { uri: 'at://did:plc:author/app.bsky.feed.post/1', cid: 'cid',
      author: { did: 'did:plc:author', handle: 'author.test' }, indexedAt: '2026-10-09T12:00:00Z',
      record: { text: 'update', embed }, embed },
    ...(repost ? { reason: { $type: 'app.bsky.feed.defs#reasonRepost',
      by: { did: 'did:plc:reposter', handle: 'reposter.test' }, indexedAt: '2026-10-09T12:00:00Z' } } : {}),
  } as AppBskyFeedDefs.FeedViewPost;
}

describe('channel product filters', () => {
  it('excludes reposts and both quote embed types', () => {
    expect(filterFeedItemsForApp([item(undefined, true), item({ $type: 'app.bsky.embed.record#view' }),
      item({ $type: 'app.bsky.embed.recordWithMedia#view' })])).toEqual([]);
  });
  it('keeps original text, image, gallery, video and link updates', () => {
    const posts = [item(), ...['images', 'gallery', 'video', 'external'].map(type =>
      item({ $type: `app.bsky.embed.${type}#view` }))];
    expect(filterFeedItemsForApp(posts)).toEqual(posts);
  });
});
