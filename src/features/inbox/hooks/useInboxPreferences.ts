export type InboxPreferences = {
    hideReplies: boolean;
    hideQuotePosts: boolean;
    hideReposts: boolean;
};

export const DEFAULT_INBOX_PREFERENCES: InboxPreferences = {
    hideReplies: true,
    hideQuotePosts: false,
    hideReposts: false,
};

export const useInboxPreferences = () => {
    return {
        data: DEFAULT_INBOX_PREFERENCES,
    };
};
