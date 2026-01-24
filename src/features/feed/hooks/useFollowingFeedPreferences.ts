export type FollowingFeedPreferences = {
    hideReplies: boolean;
    hideQuotePosts: boolean;
    hideReposts: boolean;
};

export const DEFAULT_FOLLOWING_FEED_PREFERENCES: FollowingFeedPreferences = {
    hideReplies: true,
    hideQuotePosts: false,
    hideReposts: false,
};

export const useFollowingFeedPreferences = () => {
    return {
        data: DEFAULT_FOLLOWING_FEED_PREFERENCES,
    };
};
