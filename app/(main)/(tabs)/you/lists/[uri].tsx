import React from 'react';
import { View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getProfilePath } from '@/core/config';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';

import { Screen } from '@/design/components/navigation';
import { Header } from '@/design/components/header';
import { AppText } from '@/design/components/typography';
import { useListMembers } from '@/features/list/hooks/useListMembers';
import { usePinnedItems } from '@/features/list/hooks/usePinnedItems';
import { IconButton } from '@/design/components/buttons';
import { Icon } from '@/design/components/icons';
import { Row, Stack } from '@/design/components/lists';
import { Avatar } from '@/design/components/icons';
import { ProfileList } from '@/features/user/ProfileList';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

export default function ListDetailsScreen() {
    const { uri } = useLocalSearchParams<{ uri: string }>();
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();

    // Clean URI because sometimes it comes encoded
    const decodedUri = decodeURIComponent(uri as string);
    const { list, isLoading, items } = useListMembers(decodedUri);
    const { pinnedUris, togglePin } = usePinnedItems();

    const isPinned = pinnedUris.includes(decodedUri);

    const users = React.useMemo(() => {
        return items?.map((item: any) => item.subject) || [];
    }, [items]);

    return (
        <Screen noPadding>
            <Header
                title={list?.name || t('lists.details', 'List Details')}
                showBackButton
                onBackPress={() => router.replace('/you/lists')}
                rightActions={[{
                    icon: isPinned ? 'PinIcon' : 'PinOffIcon',
                    onPress: () => togglePin.mutate(decodedUri),
                    accessibilityLabel: isPinned ? 'Unpin' : 'Pin'
                }]}
            />

            {isLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                </View>
            ) : (
                <View style={{ flex: 1 }}>
                    <ProfileList
                        users={users}
                        variant="list"

                        ListHeaderComponent={
                            <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.outlineVariant }}>
                                <Row align="center" style={{ marginBottom: 12 }}>
                                    {list?.avatar ? (
                                        <Avatar uri={list.avatar} size={60} style={{ marginRight: 12 }} />
                                    ) : (
                                        <View style={{ width: 60, height: 60, borderRadius: 8, marginRight: 12, backgroundColor: theme.colors.surfaceVariant, alignItems: 'center', justifyContent: 'center' }}>
                                            <Icon name="ListIcon" size={24} color={theme.colors.textSecondary} />
                                        </View>
                                    )}
                                    <Stack style={{ flex: 1 }}>
                                        <AppText variant="h3" style={{ fontWeight: 'bold' }}>{list?.name}</AppText>
                                        <AppText variant="label" color={theme.colors.textSecondary}>
                                            {t('lists.by', 'by @{{handle}}', { handle: list?.creator.handle })}
                                        </AppText>
                                    </Stack>
                                </Row>

                                {list?.description && (
                                    <AppText style={{ marginBottom: 12 }}>{list.description}</AppText>
                                )}

                                <Row align="center" style={{ backgroundColor: theme.colors.surfaceVariant, padding: 8, borderRadius: 8 }}>
                                    <AppText variant="label" numberOfLines={1} color={theme.colors.primary} style={{ flex: 1, fontSize: fontSize.xs }}>
                                        {`https://bsky.app/profile/${list?.creator.handle}/lists/${decodedUri.split('/').pop()}`}
                                    </AppText>
                                    <IconButton
                                        icon="CopyIcon"
                                        size={16}
                                        onPress={() => {
                                            // TODO: Copy to clipboard
                                        }}
                                    />
                                </Row>

                                <AppText style={{ marginTop: 8, fontSize: fontSize.xs, color: theme.colors.textSecondary }}>
                                    {t('lists.memberCount', { count: items?.length || 0 })}
                                </AppText>
                            </View>
                        }
                        onUserPress={(user) => {
                            router.push(getProfilePath(user.handle) as any);
                        }}
                    />
                </View>
            )}
        </Screen>
    );
}
