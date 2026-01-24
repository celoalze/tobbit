import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';

export type FollowingFeedPreferences = {
    hideReplies: boolean;
    hideQuotePosts: boolean;
    hideReposts: boolean;
};

export const DEFAULT_FOLLOWING_FEED_PREFERENCES: FollowingFeedPreferences = {
    hideReplies: true,
    hideQuotePosts: true,
    hideReposts: false,
};

const extractFollowingFeedPreferences = (preferences: any[] | undefined): FollowingFeedPreferences => {
    const pref = preferences?.find(
        (p) => p?.$type === 'app.bsky.actor.defs#feedViewPref' && p?.feed === 'home'
    );

    if (!pref) {
        return { ...DEFAULT_FOLLOWING_FEED_PREFERENCES };
    }

    return {
        // Replies are always hidden in this app, ignore external client prefs.
        hideReplies: true,
        hideQuotePosts: pref.hideQuotePosts ?? DEFAULT_FOLLOWING_FEED_PREFERENCES.hideQuotePosts,
        hideReposts: pref.hideReposts ?? DEFAULT_FOLLOWING_FEED_PREFERENCES.hideReposts,
    };
};

export const useFollowingFeedPreferences = () => {
    const { agent } = useSession();

    const query = useQuery({
        queryKey: ['following-feed-preferences', agent?.session?.did],
        enabled: !!agent?.session?.did,
        queryFn: async () => {
            const res = await agent.app.bsky.actor.getPreferences();
            return extractFollowingFeedPreferences(res.data?.preferences ?? []);
        },
        staleTime: 60000,
    });

    return {
        ...query,
        data: query.data ?? DEFAULT_FOLLOWING_FEED_PREFERENCES,
    };
};
