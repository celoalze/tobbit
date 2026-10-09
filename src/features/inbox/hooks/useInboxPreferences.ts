export type InboxPreferences = {
    hideReplies: boolean;
    hideQuotePosts: boolean;
    hideReposts: boolean;
};

export const DEFAULT_INBOX_PREFERENCES: InboxPreferences = {
    hideReplies: true,
    hideQuotePosts: true,
    hideReposts: true,
};

export const useInboxPreferences = () => {
    return {
        data: DEFAULT_INBOX_PREFERENCES,
    };
};
