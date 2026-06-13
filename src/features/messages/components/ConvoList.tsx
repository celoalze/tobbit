import React from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';

import { useTheme } from '@/design/theme';
import { AppText, Icon } from '@/design/components';
import { useConversationsList, useConvoRequestsList, useUnreadCountsQuery } from '../hooks/useConversations';
import { ConvoItem } from './ConvoItem';
import { ConvoView } from '../types';

interface ConvoListProps {
    activeConvoId?: string;
}

export function ConvoList({ activeConvoId }: ConvoListProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();

    const {
        data,
        isLoading,
        isRefetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        refetch,
    } = useConversationsList();

    const { data: requestsData } = useConvoRequestsList(1);
    const { data: unreadCounts } = useUnreadCountsQuery();

    const conversations = data?.pages.flatMap((page) => page.convos) || [];
    const hasRequests = (requestsData?.pages[0]?.requests.length ?? 0) > 0;
    const unreadRequestCount = unreadCounts?.unreadRequestConvos ?? 0;

    const handlePressConvo = (convo: ConvoView) => {
        router.push(`/messages/${convo.id}` as any);
    };

    if (isLoading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    const ListHeaderComponent = () => {
        if (!hasRequests) return null;
        return (
            <TouchableOpacity
                onPress={() => router.push('/messages/requests' as any)}
                style={[
                    styles.requestsRow,
                    {
                        borderBottomColor: theme.colors.border,
                    },
                ]}
                accessibilityLabel={`${t('messages.messageRequests') || 'Message Requests'}, ${unreadRequestCount} unread`}
                accessibilityRole="button"
            >
                <View style={styles.requestsLeft}>
                    <Icon name="mail" size={24} color={theme.colors.primary} />
                    <AppText style={styles.requestsText}>
                        {t('messages.messageRequests') || 'Message Requests'}
                    </AppText>
                </View>
                {unreadRequestCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
                        <AppText
                            variant="caption"
                            style={{
                                color: theme.colors.onPrimary,
                                fontWeight: '700',
                                fontSize: 10,
                            }}
                        >
                            {unreadRequestCount}
                        </AppText>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <FlashList
                data={conversations}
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
                ListHeaderComponent={ListHeaderComponent}
                renderItem={({ item }) => (
                    <ConvoItem
                        convo={item}
                        isActive={item.id === activeConvoId}
                        onPress={() => handlePressConvo(item)}
                    />
                )}
                ListFooterComponent={() =>
                    isFetchingNextPage ? (
                        <View style={styles.footerLoader}>
                            <ActivityIndicator size="small" color={theme.colors.primary} />
                        </View>
                    ) : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <AppText color={theme.colors.textSecondary} style={{ textAlign: 'center' }}>
                            {t('messages.emptyConversations') || 'No conversations yet.\nStart a new conversation with a user!'}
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
        padding: 24,
    },
    footerLoader: {
        paddingVertical: 16,
        alignItems: 'center',
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    requestsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: 0.5,
    },
    requestsLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    requestsText: {
        marginLeft: 12,
        fontSize: 16,
        fontWeight: '600',
    },
    badge: {
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
});
