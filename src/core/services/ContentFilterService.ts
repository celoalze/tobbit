import {
    AppBskyEmbedExternal,
    AppBskyEmbedImages,
    AppBskyEmbedRecord,
    AppBskyEmbedRecordWithMedia,
    AppBskyEmbedVideo,
    AppBskyFeedDefs,
    AppBskyEmbedGallery,
} from '@atproto/api';

export const isMediaOnlyPostView = (post: AppBskyFeedDefs.PostView): boolean => {
    const record = post?.record as any;
    const embed = post?.embed ?? record?.embed;

    if (!embed) return false;
    if (AppBskyEmbedRecord.isView(embed) || AppBskyEmbedRecordWithMedia.isView(embed)) return false;
    if (AppBskyEmbedExternal.isView(embed)) return false;
    if (AppBskyEmbedImages.isView(embed)) return true;
    if (AppBskyEmbedGallery.isView(embed)) return true;
    if (AppBskyEmbedVideo.isView(embed)) return true;
    return false;
};

export const isSupportedPostView = (post: AppBskyFeedDefs.PostView): boolean => {
    const record = post?.record as any;
    const embed = post?.embed ?? record?.embed;

    if (!embed) return true;
    if (AppBskyEmbedRecord.isView(embed) || AppBskyEmbedRecordWithMedia.isView(embed)) return false;
    if (AppBskyEmbedExternal.isView(embed)) return true;
    if (AppBskyEmbedImages.isView(embed)) return true;
    if (AppBskyEmbedGallery.isView(embed)) return true;
    if (AppBskyEmbedVideo.isView(embed)) return true;
    return false;
};

export const isSupportedFeedItem = (item: AppBskyFeedDefs.FeedViewPost): boolean => {
    const record = item?.post?.record as any;
    const isReply = !!item?.reply || !!record?.reply;
    const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
    const isRepostOfReply = isRepost && !!record?.reply;
    if (isReply || isRepostOfReply) return false;

    return isSupportedPostView(item.post);
};

type FilterCacheOptions = {
    cacheKey?: string | number;
};

const filterCache = {
    key: undefined as string | number | undefined,
    map: new Map<string, boolean>(),
};

const MAX_FILTER_CACHE = 5000;

const getFeedItemCacheKey = (item: AppBskyFeedDefs.FeedViewPost): string => {
    const record = item?.post?.record as any;
    const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
    const repostBy = isRepost ? (item?.reason as any)?.by?.did ?? 'unknown' : 'none';
    const repostAt = isRepost ? (item?.reason as any)?.indexedAt ?? 'unknown' : 'none';
    const replyFlag = record?.reply ? 'reply' : 'no-reply';
    const uri = item?.post?.uri ?? 'unknown';
    const cid = (item?.post as any)?.cid ?? 'unknown';
    return `${uri}::${cid}::${repostBy}::${repostAt}::${replyFlag}`;
};

const isSupportedFeedItemCached = (
    item: AppBskyFeedDefs.FeedViewPost,
    options?: FilterCacheOptions,
): boolean => {
    if (options?.cacheKey !== undefined && options.cacheKey !== filterCache.key) {
        filterCache.key = options.cacheKey;
        filterCache.map.clear();
    }

    const key = getFeedItemCacheKey(item);
    const cached = filterCache.map.get(key);
    if (cached !== undefined) return cached;

    const value = isSupportedFeedItem(item);
    if (filterCache.map.size >= MAX_FILTER_CACHE) {
        filterCache.map.clear();
    }
    filterCache.map.set(key, value);
    return value;
};

export const filterFeedItemsForApp = (
    items: AppBskyFeedDefs.FeedViewPost[],
    options?: FilterCacheOptions,
): AppBskyFeedDefs.FeedViewPost[] => {
    return items.filter((item) => isSupportedFeedItemCached(item, options));
};

export const shouldKeepNotification = (
    reason: string,
    post?: AppBskyFeedDefs.PostView,
): boolean => {
    if (reason === 'quote') return false;
    if (reason === 'follow') return true;

    if (!post) {
        return reason === 'like' || reason === 'repost';
    }

    return isSupportedPostView(post);
};
