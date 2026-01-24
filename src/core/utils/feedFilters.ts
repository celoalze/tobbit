import { AppBskyFeedDefs } from '@atproto/api';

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
