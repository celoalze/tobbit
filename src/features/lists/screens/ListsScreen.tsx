import React, { useCallback } from 'react';
import { View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTheme } from '@/design/theme';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';

import { Screen } from '@/design/components/navigation';
import { Header } from '@/design/components/header';
import { AppText } from '@/design/components/typography/AppText';
import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { Icon } from '@/design/components/icons';
import { IconButton } from '@/design/components/buttons';
import { TouchableRipple } from '@/design/components/buttons';
import { useLists } from '@/features/lists/hooks/useLists';
import { usePinnedItems } from '@/features/lists/hooks/usePinnedItems';
import { spacing } from '@/design/tokens/spacing';
import { useSession } from '@/core/state/session';
import { getProfilePath } from '@/core/config';
import { useLayout } from '@/core/contexts/LayoutContext';
import { safeGoBack } from '@/core/utils';

export const ListsScreen = () => {
    const { t } = useTranslation();
    const router = useRouter();
    const theme = useTheme();
    const { setActiveSection } = useLayout();

    useFocusEffect(
        useCallback(() => {
            setActiveSection('lists');
        }, [setActiveSection])
    );
    const { lists: myLists, isLoading: isMyListsLoading } = useLists();
    const { pinnedUris, togglePin, reorderPinned, isLoading: isPinnedLoading } = usePinnedItems();
    const { agent } = useSession();

    // Fetch details for pinned lists
    const { data: pinnedLists, isLoading: isPinnedDetailsLoading } = useQuery({
        queryKey: ['pinnedListsDetails', pinnedUris],
        queryFn: async () => {
            if (!agent || !pinnedUris || pinnedUris.length === 0) return [];
            const promises = pinnedUris.map(uri =>
                agent.app.bsky.graph.getList({ list: uri, limit: 1 })
                    .then(res => ({ ...res.data.list, uri: res.data.list.uri }))
                    .catch(() => null)
            );
            const results = await Promise.all(promises);
            const mapped = results.filter(Boolean);
            return pinnedUris.map(uri => mapped.find((l: any) => l?.uri === uri)).filter(Boolean);
        },
        enabled: !!agent && !!pinnedUris && pinnedUris.length > 0
    });

    const handleReorder = useCallback((uri: string, direction: 'up' | 'down') => {
        if (!pinnedUris || !pinnedLists) return;
        const visibleIndex = pinnedLists.findIndex((l: any) => l.uri === uri);
        if (visibleIndex === -1) return;
        const targetVisibleIndex = direction === 'up' ? visibleIndex - 1 : visibleIndex + 1;
        if (targetVisibleIndex < 0 || targetVisibleIndex >= (pinnedLists as any[]).length) return;
        const targetUri = (pinnedLists as any[])[targetVisibleIndex]?.uri;
        if (!targetUri) return;
        const fromRealIndex = pinnedUris.indexOf(uri);
        const toRealIndex = pinnedUris.indexOf(targetUri);
        if (fromRealIndex === -1 || toRealIndex === -1) return;
        const newOrder = [...pinnedUris];
        [newOrder[fromRealIndex], newOrder[toRealIndex]] = [newOrder[toRealIndex], newOrder[fromRealIndex]];
        reorderPinned.mutate(newOrder);
    }, [pinnedUris, pinnedLists, reorderPinned]);

    const renderListItem = useCallback((item: any, isPinned: boolean, index?: number) => (
        <TouchableRipple
            key={item.uri}
            onPress={() => {
                const rkey = item.uri.split('/').pop();
                const handle = item.creator.handle || item.creator.did || 'unknown';
                router.push(`/profile/${encodeURIComponent(handle)}/lists/${rkey}` as any);
            }}
        >
            <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                {item.avatar ? (
                    <Image
                        source={{ uri: item.avatar }}
                        style={{ width: 40, height: 40, borderRadius: 4, marginRight: spacing.md }}
                    />
                ) : (
                    <View style={{ width: 40, height: 40, borderRadius: 4, marginRight: spacing.md, backgroundColor: theme.colors.surfaceVariant, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="list" size={20} color={theme.colors.textSecondary} />
                    </View>
                )}

                <Stack style={{ flex: 1 }}>
                    <AppText variant="body" style={{ fontWeight: '600' }}>{item.name}</AppText>
                    {item.description && (
                        <AppText variant="caption" color={theme.colors.textSecondary} numberOfLines={1}>{item.description}</AppText>
                    )}
                </Stack>

                <Row align="center">
                    {isPinned && index !== undefined && (
                        <>
                            <IconButton
                                icon="arrow-up"
                                size={20}
                                disabled={index === 0}
                                onPress={() => handleReorder(item.uri, 'up')}
                                accessibilityLabel={t('lists.moveUp') || 'Move up'}
                            />
                            <IconButton
                                icon="arrow-down"
                                size={20}
                                disabled={!pinnedLists || index === ((pinnedLists as any[]).length - 1)}
                                onPress={() => handleReorder(item.uri, 'down')}
                                accessibilityLabel={t('lists.moveDown') || 'Move down'}
                            />
                        </>
                    )}
                    <IconButton
                        icon={isPinned ? "pin" : "pin-off"}
                        size={20}
                        onPress={() => togglePin.mutate(item.uri)}
                        accessibilityLabel={isPinned ? (t('lists.unpin') || 'Unpin') : (t('lists.pin') || 'Pin')}
                    />
                </Row>
            </Row>
        </TouchableRipple>
    ), [router, theme, pinnedLists, handleReorder, togglePin]);

    const renderItem = useCallback(({ item }: { item: any }) => {
        const isPinned = pinnedUris?.includes(item.uri) || false;
        return renderListItem(item, isPinned);
    }, [renderListItem, pinnedUris]);

    const isLoading = isMyListsLoading || isPinnedLoading || isPinnedDetailsLoading;

    return (
        <Screen noPadding>
            <Header
                title={t('lists.title')}
                showBackButton
                onBackPress={() => safeGoBack(router, '/you')}
            />

            {isLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                </View>
            ) : (
                <FlashList
                    data={myLists}
                    keyExtractor={(item) => item.uri}
                    renderItem={renderItem}
                    extraData={pinnedUris}
                    drawDistance={600}
                    contentContainerStyle={{ paddingBottom: 80 }}
                    ListHeaderComponent={
                        <View>
                            {pinnedLists && pinnedLists.length > 0 && (
                                <View>
                                    <AppText variant="label" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }} color={theme.colors.textSecondary}>
                                        {t('lists.pinned')}
                                    </AppText>
                                    {pinnedLists.map((item: any, index: number) => renderListItem(item, true, index))}
                                    <View style={{ height: 1, backgroundColor: theme.colors.outlineVariant, marginVertical: 8 }} />
                                </View>
                            )}
                            <AppText variant="label" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }} color={theme.colors.textSecondary}>
                                {t('lists.allLists')}
                            </AppText>
                        </View>
                    }
                    ListEmptyComponent={
                        <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                            <AppText variant="body" color={theme.colors.textSecondary}>
                                {t('lists.empty')}
                            </AppText>
                        </View>
                    }
                />
            )}

            <TouchableOpacity
                onPress={() => router.push('/lists/create')}
                style={{
                    position: 'absolute',
                    right: 16,
                    bottom: 16,
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    backgroundColor: theme.colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    elevation: 4,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.25,
                    shadowRadius: 4,
                }}
            >
                <Icon name="add" size={24} color={theme.colors.onPrimary} />
            </TouchableOpacity>
        </Screen>
    );
};

export default ListsScreen;
