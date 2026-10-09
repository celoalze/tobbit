import type { AppBskyFeedDefs } from '@atproto/api';
import { channelEmbedType, isChannelPost, isChannelUpdate } from '@/core/utils/feedPolicy';

export const isMediaOnlyPostView = (post: AppBskyFeedDefs.PostView): boolean => {
    const type = channelEmbedType(post);
    return type === 'app.bsky.embed.images#view' || type === 'app.bsky.embed.gallery#view' || type === 'app.bsky.embed.video#view';
};

export const isSupportedPostView = (post: AppBskyFeedDefs.PostView): boolean => isChannelPost(post);
export const isSupportedFeedItem = (item: AppBskyFeedDefs.FeedViewPost): boolean => isChannelUpdate(item);

type FilterCacheOptions = { cacheKey?: string | number };
// The shared policy is a constant-time structural check. Avoid retaining thousands
// of composite string keys for a cheaper operation than allocating those keys.
export const filterFeedItemsForApp = (
    items: AppBskyFeedDefs.FeedViewPost[],
    _options?: FilterCacheOptions,
): AppBskyFeedDefs.FeedViewPost[] => items.filter(isSupportedFeedItem);

export const shouldKeepNotification = (reason: string, post?: AppBskyFeedDefs.PostView): boolean => {
    if (reason === 'quote') return false;
    if (reason === 'follow') return true;
    if (!post) return reason === 'like' || reason === 'repost';
    return isSupportedPostView(post);
};
