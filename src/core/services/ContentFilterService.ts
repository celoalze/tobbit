import {
    AppBskyEmbedExternal,
    AppBskyEmbedImages,
    AppBskyEmbedRecord,
    AppBskyEmbedRecordWithMedia,
    AppBskyEmbedVideo,
    AppBskyFeedDefs,
} from '@atproto/api';

export const isMediaOnlyPostView = (post: AppBskyFeedDefs.PostView): boolean => {
    const record = post?.record as any;
    const embed = post?.embed ?? record?.embed;

    if (!embed) return false;
    if (AppBskyEmbedRecord.isView(embed) || AppBskyEmbedRecordWithMedia.isView(embed)) return false;
    if (AppBskyEmbedExternal.isView(embed)) return false;
    if (AppBskyEmbedImages.isView(embed)) return true;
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

export const filterFeedItemsForApp = (
    items: AppBskyFeedDefs.FeedViewPost[],
): AppBskyFeedDefs.FeedViewPost[] => {
    return items.filter(isSupportedFeedItem);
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
