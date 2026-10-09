import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';

export const usePinnedItems = () => {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    const { data: preferences, isLoading } = useQuery({
        queryKey: ['preferences', session?.did ?? 'anon'],
        queryFn: async () => {
            if (!agent) return null;
            // Use high-level getPreferences which handles V1/V2 normalization
            return await agent.getPreferences();
        },
        enabled: !!session?.did,
    });

    // savedFeeds from getPreferences is already normalized
    const savedFeeds = preferences?.savedFeeds || [];
    const listFeeds = savedFeeds.filter((f) =>
        f?.type === 'list' || (typeof f?.value === 'string' && f.value.includes('app.bsky.graph.list'))
    );
    const pinnedUris: string[] = listFeeds.filter((f) => f.pinned).map((f) => f.value);
    const savedUris: string[] = listFeeds.map((f) => f.value);

    const togglePin = useMutation({
        mutationFn: async (uri: string) => {
            if (!agent) return;
            if (!uri.includes('app.bsky.graph.list')) {
                return;
            }

            // Fetch fresh prefs
            const currentPrefs = await agent.getPreferences();
            const feeds = currentPrefs.savedFeeds;

            const existing = feeds.find((f) => f.value === uri);

            if (existing) {
                // Toggle pinned property
                // We must use overwriteSavedFeeds with the updated list
                const updatedFeeds = feeds.map((f) =>
                    f.value === uri ? { ...f, pinned: !f.pinned } : f
                );
                await agent.overwriteSavedFeeds(updatedFeeds);
            } else {
                // It's not in saved feeds, add it
                // addSavedFeeds appends. We can specify pinned: true
                const isList = uri.includes('app.bsky.graph.list');
                await agent.addSavedFeeds([{
                    type: isList ? 'list' : 'feed',
                    value: uri,
                    pinned: true,
                    // SDK handles ID generation if omitted, usually
                }]);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['preferences'] });
        }
    });

    const reorderPinned = useMutation({
        mutationFn: async (newOrder: string[]) => {
            if (!agent) return;

            const currentPrefs = await agent.getPreferences();
            const feeds = currentPrefs.savedFeeds;

            // Reconstruct the full list with the new order for pinned items
            const feedsMap = new Map(feeds.map((f) => [f.value, f] as const));
            const reorderedFeeds: typeof feeds = [];

            // 1. Add pinned items in order
            for (const uri of newOrder) {
                const feed = feedsMap.get(uri);
                if (feed) {
                    reorderedFeeds.push({ ...feed, pinned: true }); // Ensure pinned is true
                    feedsMap.delete(uri);
                }
            }

            // 2. Append remaining (unpinned or unsaved(?)) items
            // If something was pinned but not in newOrder, it stays as is (appended). 
            // BUT usually reorder newOrder includes ALL pinned items.
            // If the map still has items, just append them.

            feedsMap.forEach((feed) => {
                reorderedFeeds.push(feed);
            });

            await agent.overwriteSavedFeeds(reorderedFeeds);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['preferences'] });
        }
    });

    return {
        pinnedUris,
        savedUris,
        togglePin,
        reorderPinned,
        isLoading
    };
};

