import React, { memo, useState, useMemo, useCallback } from 'react';
import { View, Platform, useWindowDimensions, RefreshControl } from 'react-native';
import { TouchableRipple } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { FlashList } from '@shopify/flash-list';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { layout } from '@/design/tokens/layout';
import { useSession } from '@/core/state/session';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { formatNumber } from '@/core/utils';

import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { Avatar } from '@/design/components/icons';
import { Spinner } from '@/design/components/progress';

// ----------------------------------------------------------------------
// Interfaces
// ----------------------------------------------------------------------

export interface User {
    did: string;
    handle: string;
    displayName?: string;
    avatar?: string;
    description?: string;
    followersCount?: number;
    followingCount?: number;
    postsCount?: number;
    viewer?: {
        following?: boolean;
        followedBy?: boolean;
    };
}

export interface ProfileCardProps {
    user: User;
    onPress: (user: User) => void;
    onFollowToggle?: (user: User) => void;
    onRemoveUser?: (user: User) => void;
    showFollowButton?: boolean;
    isPending?: boolean;
    t: (key: string, defaultValue?: string) => string;
}

export interface ProfileListProps {
    users: User[];
    onUserPress?: (user: User) => void;
    onFollowToggle?: (user: User, following: boolean) => void;
    onRemoveUser?: (user: User) => void;
    showFollowButton?: boolean;
    showUserStats?: boolean;
    emptyMessage?: string;
    loading?: boolean;
    onRefresh?: () => void;
    onLoadMore?: () => void;
    hasMore?: boolean;
    style?: any;
    contentContainerStyle?: any;
    ListHeaderComponent?: React.ReactElement;
    ListFooterComponent?: React.ReactElement;
    ListEmptyComponent?: React.ReactElement;
    variant?: 'grid' | 'list'; // Default to grid per request
}

// ----------------------------------------------------------------------
// ProfileCard Component
// ----------------------------------------------------------------------

export const ProfileCard = memo(({
    user,
    onPress,
    onFollowToggle,
    onRemoveUser,
    showFollowButton = true,
    isPending,
    t
}: ProfileCardProps) => {
    const { theme } = useAppTheme();

    return (
        <TouchableRipple
            onPress={() => onPress(user)}
            style={{
                borderRadius: radius.md,
                backgroundColor: 'transparent',
                overflow: 'hidden',
                marginBottom: spacing.xs,
            }}
        >
            <Row
                align="center"
                style={{
                    padding: spacing.sm,
                }}
            >
                <Avatar
                    size={48}
                    uri={user.avatar}
                    style={{ marginRight: spacing.sm }}
                    fallbackIcon="account"
                />

                <Stack style={{ flex: 1, justifyContent: 'center' }}>
                    <Row align="center" gap="xxs">
                        <AppText variant="body" style={{ fontWeight: 'bold' }} numberOfLines={1}>
                            {user.displayName || user.handle}
                        </AppText>
                    </Row>

                    <AppText variant="caption" color={theme.colors.textSecondary} numberOfLines={1}>
                        {user.followersCount !== undefined
                            ? `${formatNumber(user.followersCount)} ${t('profile.followers', 'followers')}`
                            : `@${user.handle}`}
                    </AppText>
                </Stack>

                {onRemoveUser && (
                    <Button
                        variant="ghost"
                        size="sm"
                        label={t('common.remove', 'Remove')}
                        onPress={() => onRemoveUser(user)}
                        loading={isPending}
                        disabled={isPending}
                        style={{ minWidth: 80, marginLeft: spacing.sm }}
                        textColor={theme.colors.error}
                    />
                )}

                {!onRemoveUser && showFollowButton && onFollowToggle && (
                    <Button
                        variant={user.viewer?.following ? "secondary" : "primary"}
                        size="sm"
                        label={user.viewer?.following ? t('common.following', 'Following') : t('common.follow', 'Follow')}
                        onPress={() => onFollowToggle(user)}
                        loading={isPending}
                        disabled={isPending}
                        style={{ minWidth: 90, marginLeft: spacing.sm, borderRadius: 20 }}
                    />
                )}
            </Row>
        </TouchableRipple>
    );
});

// ----------------------------------------------------------------------
// UserList Component
// ----------------------------------------------------------------------

export function ProfileList({
    users,
    onUserPress,
    onFollowToggle,
    onRemoveUser,
    showFollowButton = true,
    showUserStats = false,
    emptyMessage,
    loading = false,
    onRefresh,
    onLoadMore,
    hasMore = false,
    style,
    contentContainerStyle,
    ListHeaderComponent,
    ListFooterComponent,
    ListEmptyComponent,
    variant = 'grid',
}: ProfileListProps) {
    const { width } = useWindowDimensions();
    const { theme, isThemeReady } = useAppTheme();
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { agent } = useSession();
    const [pendingDid, setPendingDid] = useState<string | null>(null);

    // Responsive Grid Calculation
    const numColumns = useMemo(() => {
        if (variant === 'list') return 1;
        if (width >= 1200) return 6;
        if (width >= 800) return 3;
        return 2;
    }, [width, variant]);

    // Follow Mutation
    const followMutation = useMutation({
        mutationFn: async ({ did, follow, followUri }: { did: string; follow: boolean; followUri?: string }) => {
            if (!agent) throw new Error('Usuário não autenticado');

            if (follow) {
                return await agent.follow(did);
            } else {
                if (!followUri) throw new Error('Follow URI ausente para desfazer follow');
                return await agent.deleteFollow(followUri);
            }
        },
        onSuccess: (result, { did, follow }) => {
            queryClient.invalidateQueries({ queryKey: ['search-suggested-profiles'] });
            queryClient.invalidateQueries({ queryKey: ['recommendations'] });
            queryClient.invalidateQueries({ queryKey: ['suggested-follows'] });

            const followUriString: string | undefined = follow ? (result as any)?.uri : undefined;
            queryClient.setQueryData(['suggested-follows'], (oldData: User[] | undefined) => {
                if (!oldData) return oldData;
                return oldData.map(user =>
                    user.did === did
                        ? { ...user, viewer: { ...user.viewer, following: followUriString } }
                        : user
                );
            });

            const updatePages = (data: any) => {
                if (!data || !("pages" in data)) return data;
                return {
                    ...data,
                    pages: (data as any).pages.map((page: any) => ({
                        ...page,
                        users: page.users.map((u: any) =>
                            u.did === did
                                ? { ...u, viewer: { ...u.viewer, following: followUriString } }
                                : u
                        ),
                    })),
                };
            };

            ["profile-followers", "profile-following"].forEach((prefix) => {
                const queries = queryClient.getQueriesData().filter(
                    ([key]) => Array.isArray(key) && key[0] === prefix
                );
                queries.forEach(([key, qData]) => {
                    queryClient.setQueryData(key, updatePages(qData as any));
                });
            });

            const user = users.find(u => u.did === did);
            if (user && onFollowToggle) {
                onFollowToggle(user, follow);
            }
        },
        onError: (error) => {
            console.error('🔴 Erro no follow/unfollow:', error);
        },
        onSettled: () => {
            setPendingDid(null);
        },
        onMutate: async ({ did, follow }) => {
            const queryKeysToUpdate = [
                ['profile-followers'],
                ['profile-following'],
                ['suggested-follows'],
            ];
            queryKeysToUpdate.forEach((prefix) => {
                queryClient.cancelQueries({ queryKey: prefix });
            });

            const followUriString = follow ? 'optimistic' : undefined;
            const updatePages = (data: any) => {
                if (!data || !('pages' in data)) return data;
                return {
                    ...data,
                    pages: (data as any).pages.map((page: any) => ({
                        ...page,
                        users: page.users.map((u: any) =>
                            u.did === did
                                ? { ...u, viewer: { ...u.viewer, following: followUriString } }
                                : u
                        ),
                    })),
                };
            };

            queryClient.setQueriesData({ predicate: (q) => Array.isArray(q.queryKey) && ['profile-followers', 'profile-following', 'suggested-follows'].includes((q.queryKey as any)[0]) }, (oldData: any) => updatePages(oldData));

            return { did, follow };
        },
    });

    const handleFollowToggle = useCallback((user: User) => {
        const isFollowing = !!user.viewer?.following;
        setPendingDid(user.did);
        followMutation.mutate({ did: user.did, follow: !isFollowing, followUri: user.viewer?.following as string | undefined });
    }, [followMutation]);

    if (!isThemeReady || !theme || !theme.colors) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <AppText>{t('common.loading')}</AppText>
            </View>
        );
    }

    const handleUserPress = useCallback((user: User) => {
        if (onUserPress) {
            onUserPress(user);
        }
    }, [onUserPress]);

    const renderUser = useCallback(({ item: user }: { item: User }) => {
        return (
            <ProfileCard
                user={user}
                onPress={handleUserPress}
                onFollowToggle={handleFollowToggle}
                onRemoveUser={onRemoveUser}
                showFollowButton={showFollowButton && !!agent}
                t={t}
                isPending={pendingDid === user.did && followMutation.isPending}
            />
        );
    }, [agent, followMutation.isPending, handleFollowToggle, handleUserPress, onRemoveUser, pendingDid, showFollowButton, t]);

    const renderEmpty = useCallback(() => {
        if (ListEmptyComponent) {
            return ListEmptyComponent;
        }

        return (
            <Stack style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xxl, alignItems: 'center' }}>
                <AppText style={{ textAlign: 'center' }} color={theme.colors.textSecondary} variant="body">
                    {emptyMessage || t('common.noUsersFound')}
                </AppText>
            </Stack>
        );
    }, [ListEmptyComponent, emptyMessage, t, theme.colors.textSecondary]);

    const renderFooter = useCallback(() => {
        const content = (() => {
            if (ListFooterComponent) return ListFooterComponent;
            if ((hasMore && !loading) || loading) {
                return (
                    <Stack style={{ padding: spacing.lg, alignItems: 'center' }}>
                        <Spinner />
                    </Stack>
                );
            }
            return null;
        })();

        if (!content) return null;
        return content;
    }, [ListFooterComponent, hasMore, loading]);

    return (
        <View style={[{ flex: 1 }, style]}>
            <FlashList
                key={variant === 'grid' ? `grid-${numColumns}` : 'list'}
                data={users}
                renderItem={renderUser}
                keyExtractor={(item) => item.did}
                estimatedItemSize={variant === 'grid' ? 180 : 80}
                getItemType={(item) => 'user'}
                numColumns={variant === 'grid' ? numColumns : 1}
                contentContainerStyle={[
                    { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
                    contentContainerStyle,
                    users.length === 0 && { flex: 1, justifyContent: 'center', alignItems: 'center' }
                ]}
                ListHeaderComponent={ListHeaderComponent}
                ListFooterComponent={renderFooter}
                ListEmptyComponent={renderEmpty}
                onRefresh={onRefresh}
                refreshing={loading}
                onEndReached={hasMore ? onLoadMore : undefined}
                onEndReachedThreshold={0.5}
                showsVerticalScrollIndicator={false}
                style={{ flex: 1 }}
            />
        </View>
    );
}

export default ProfileCard;
