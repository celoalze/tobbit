import React, { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useSession } from '@/core/state/session';
import { DEFAULT_FRIENDS_FEED_URI } from '@/core/config';
import { usePinnedItems } from '@/features/list/hooks/usePinnedItems';
import { Chips, ChipItem } from '@/design/components/chips';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { spacing } from '@/design/tokens/spacing';

interface InboxFilterBarProps {
    selectedFeed: string;
    onSelectFeed: (feed: string) => void;
}

export const InboxFilterBar = ({ selectedFeed, onSelectFeed }: InboxFilterBarProps) => {
    const { t } = useTranslation();
    const router = useRouter();
    const { agent } = useSession();
    const { pinnedUris } = usePinnedItems();

    // 1. Fetch details for all pinned URIs to get their names
    // We use useQueries to run them in parallel
    const listQueries = useQueries({
        queries: pinnedUris.map(uri => ({
            queryKey: ['list-info', uri],
            queryFn: async () => {
                if (!agent) return null;
                if (!uri.startsWith('at://')) return null;
                const isList = uri.includes('app.bsky.graph.list');
                try {
                    if (isList) {
                        const res = await agent.app.bsky.graph.getList({ list: uri, limit: 1 });
                        return { uri, name: res.data.list.name };
                    } else {
                        // It's a feed generator
                        const res = await agent.app.bsky.feed.getFeedGenerator({ feed: uri });
                        return { uri, name: res.data.view.displayName };
                    }
                } catch (e) {
                    return { uri, name: 'Items' }; // Fallback
                }
            },
            enabled: !!agent,
            staleTime: 1000 * 60 * 5, // 5 minutes
        }))
    });

    const items: ChipItem[] = useMemo(() => {
        // Base "All" chip
        const baseItems: ChipItem[] = [
            { id: 'following', label: t('navigation.all', 'All') },
            ...(DEFAULT_FRIENDS_FEED_URI
                ? [{ id: DEFAULT_FRIENDS_FEED_URI, label: t('feed.friends', 'Friends') }]
                : []),
        ];

        // Map queries to items
        const pinnedItems = listQueries.map((q, index) => {
            const data = q.data;
            if (!data) return null;

            // Filter: Only allow Lists (app.bsky.graph.list)
            // The user explicitly requested "only lists", so we exclude feed generators
            if (!data.uri.includes('app.bsky.graph.list')) {
                return null;
            }

            return {
                id: data.uri,
                label: data.name
            };
        }).filter(Boolean) as ChipItem[];

        return [...baseItems, ...pinnedItems, { id: 'create-list', label: '', icon: 'plus' }];
    }, [listQueries, t]);

    const handleSelect = (id: string) => {
        if (id === 'create-list') {
            router.push('/you/lists/create');
            return;
        }
        onSelectFeed(id);
    };

    return (
        <View>
            <Chips
                items={items}
                selectedId={selectedFeed}
                onSelect={handleSelect}
            />
        </View>
    );
};
