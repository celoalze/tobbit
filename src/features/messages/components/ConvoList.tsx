import React, { useMemo } from 'react';
import { View, StyleSheet, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useRouter, usePathname } from 'expo-router';

import { useTheme } from '@/design/theme';
import { AppText, Spinner } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { useConversationsList, useConvoRequestsList } from '../hooks/useConversations';
import { ConvoItem } from './ConvoItem';
import { ConvoView } from '../types';
import { useSession } from '@/core/state/session';

interface ConvoListProps {
    activeConvoId?: string;
    selectedFilter: 'inbox' | 'requests';
    searchQuery: string;
}

export function ConvoList({ activeConvoId, selectedFilter, searchQuery }: ConvoListProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const pathname = usePathname();
    const { session } = useSession();

    const activeId = useMemo(() => {
        if (activeConvoId) return activeConvoId;
        const match = pathname.match(/^\/messages\/([^/]+)/);
        if (match && match[1] !== 'requests') {
            return match[1];
        }
        return undefined;
    }, [pathname, activeConvoId]);

    const {
        data: conversationsData,
        isLoading: isConversationsLoading,
        isRefetching: isConversationsRefetching,
        fetchNextPage: fetchNextConvoPage,
        hasNextPage: hasNextConvoPage,
        isFetchingNextPage: isFetchingNextConvoPage,
        refetch: refetchConversations,
    } = useConversationsList();

    const {
        data: requestsData,
        isLoading: isRequestsLoading,
        isRefetching: isRequestsRefetching,
        fetchNextPage: fetchNextRequestsPage,
        hasNextPage: hasNextRequestsPage,
        isFetchingNextPage: isFetchingNextRequestsPage,
        refetch: refetchRequests,
    } = useConvoRequestsList();

    const selectedFilterIsInbox = selectedFilter === 'inbox';

    const currentItems = useMemo(() => {
        if (selectedFilterIsInbox) {
            return (conversationsData?.pages.flatMap((page) => page.convos) || []) as ConvoView[];
        } else {
            return (requestsData?.pages.flatMap((page) => page.requests) || []) as ConvoView[];
        }
    }, [selectedFilterIsInbox, conversationsData, requestsData]);

    const isLoading = selectedFilterIsInbox ? isConversationsLoading : isRequestsLoading;
    const isRefetching = selectedFilterIsInbox ? isConversationsRefetching : isRequestsRefetching;
    const isFetchingNextPage = selectedFilterIsInbox ? isFetchingNextConvoPage : isFetchingNextRequestsPage;
    const hasNextPage = selectedFilterIsInbox ? hasNextConvoPage : hasNextRequestsPage;

    const fetchNextPage = selectedFilterIsInbox ? fetchNextConvoPage : fetchNextRequestsPage;
    const refetch = selectedFilterIsInbox ? refetchConversations : refetchRequests;

    const filteredItems = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return currentItems;
        return currentItems.filter((convo) => {
            // Check group name
            const isGroup = (convo.kind as any)?.$type === 'chat.bsky.convo.defs#groupConvo';
            if (isGroup) {
                const groupName = (convo.kind as any)?.name?.toLowerCase() || '';
                if (groupName.includes(query)) return true;
            }
            // Check members display name or handle
            const matchMember = convo.members.some((m: any) => {
                if (m.did === session?.did) return false;
                const displayName = m.displayName?.toLowerCase() || '';
                const handle = m.handle?.toLowerCase() || '';
                return displayName.includes(query) || handle.includes(query);
            });
            if (matchMember) return true;

            // Check last message text
            const lastMsg = convo.lastMessage as any;
            if (lastMsg && lastMsg.text) {
                const text = lastMsg.text.toLowerCase();
                if (text.includes(query)) return true;
            }

            return false;
        });
    }, [currentItems, searchQuery, session?.did]);

    const handlePressConvo = (convo: ConvoView) => {
        router.push(`/messages/${convo.id}` as any);
    };

    if (isLoading) {
        return (
            <View style={styles.centerContainer}>
                <Spinner size="large" />
            </View>
        );
    }

    const emptyText = searchQuery.trim()
        ? (t('search.noResultsFound') || 'No results found')
        : selectedFilterIsInbox
            ? (t('messages.emptyConversations') || 'No conversations yet.\nStart a new conversation with a user!')
            : (t('messages.emptyRequests') || 'No message requests.');

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <FlashList
                data={filteredItems}
                extraData={activeId}
                keyExtractor={(item) => item.id}
                onEndReached={() => {
                    if (hasNextPage && !isFetchingNextPage) {
                        fetchNextPage();
                    }
                }}
                onEndReachedThreshold={0.5}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching && !isFetchingNextPage}
                        onRefresh={refetch}
                        tintColor={theme.colors.primary}
                        colors={[theme.colors.primary]}
                    />
                }
                renderItem={({ item }) => (
                    <ConvoItem
                        convo={item}
                        isActive={item.id === activeId}
                        onPress={() => handlePressConvo(item)}
                        isRequest={!selectedFilterIsInbox}
                    />
                )}
                ListFooterComponent={() =>
                    isFetchingNextPage ? (
                        <View style={styles.footerLoader}>
                            <Spinner size="small" />
                        </View>
                    ) : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <AppText color={theme.colors.textSecondary} style={{ textAlign: 'center' }}>
                            {emptyText}
                        </AppText>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.md,
    },
    footerLoader: {
        paddingVertical: spacing.sm,
        alignItems: 'center',
    },
    emptyContainer: {
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
