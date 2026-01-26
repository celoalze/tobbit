import { AppBskyFeedDefs, AppBskyEmbedRecord, AppBskyEmbedRecordWithMedia } from '@atproto/api';

export const filterOutRepliesFromFeed = (
    items: AppBskyFeedDefs.FeedViewPost[],
): AppBskyFeedDefs.FeedViewPost[] => {
    return items.filter((item) => {
        const record = item?.post?.record as any;
        const isReply = !!item?.reply || !!record?.reply;
        const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
        const isRepostOfReply = isRepost && !!record?.reply;
        return !isReply && !isRepostOfReply;
    });
};

export const filterOutQuotesFromFeed = (
    items: AppBskyFeedDefs.FeedViewPost[],
): AppBskyFeedDefs.FeedViewPost[] => {
    return items.filter((item) => {
        const record = item?.post?.record as any;
        const embed = item?.post?.embed ?? record?.embed;
        const isQuote = AppBskyEmbedRecord.isView(embed) || AppBskyEmbedRecordWithMedia.isView(embed);
        return !isQuote;
    });
};
