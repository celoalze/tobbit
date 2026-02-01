import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Share, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { Icon } from '@/design/components/icons';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/design/components/navigation';
import { Stack, Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { Spinner } from '@/design/components/progress';
import { AppBskyActorDefs } from '@atproto/api';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME, getProfilePath } from '@core/config';
import { Avatar } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { formatNumber } from '@/core/utils/format';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { Header } from '@/design/components/header';

/**
 * Profile Details Page - Side-by-side layout on desktop
 * 
 * Structure on desktop:
 * [Profile Content (scrollable)] | [Details Panel (fixed)]
 * 
 * On mobile: Just shows the details panel (stack navigation)
 */
export default function ProfileDetailsPage() {
    const { actor } = useLocalSearchParams<{ actor: string }>();
    const theme = useTheme();
    const router = useRouter();
    const { api, agent, session } = useSession();
    const { t } = useTranslation();
    const layoutMode = useLayoutMode();

    // Mute notifications state (local for now)
    const [isMuted, setIsMuted] = React.useState(false);

    // Fetch profile data
    const {
        data: profile,
        isLoading,
        isFetching,
        refetch,
        error,
    } = useQuery({
        queryKey: ['profile', actor],
        queryFn: async () => {
            if (!actor || !api) return null;
            const { data } = await api.getProfile({ actor });
            return data as AppBskyActorDefs.ProfileViewDetailed;
        },
        enabled: !!actor && !!api,
        placeholderData: () => queryClient.getQueryData(['profile', actor]) as AppBskyActorDefs.ProfileViewDetailed | undefined,
        keepPreviousData: true,
        onSuccess: (data) => upsertProfileCache(data),
    });

    const profileIsPartial = !!profile && (
        profile.followersCount === undefined ||
        profile.followsCount === undefined ||
        profile.postsCount === undefined
    );

    React.useEffect(() => {
        if (profileIsPartial && !isFetching) {
            refetch();
        }
    }, [profileIsPartial, isFetching, refetch]);

    const handleClose = () => {
        if (!actor) return;
        // Navigate back to profile without details
        router.push(getProfilePath(actor) as any);
    };

    const handleShare = async () => {
        if (!profile) return;
        const url = `https://bsky.app/profile/${profile.handle}`;
        try {
            await Share.share({
                message: `Check out ${profile.displayName || profile.handle} on Bluesky: ${url}`,
                url,
            });
        } catch (e) {
            console.error('Share failed:', e);
        }
    };

    const handleCopyLink = async () => {
        if (!profile) return;
        const url = `https://bsky.app/profile/${profile.handle}`;
        if (Platform.OS === 'web' && navigator.clipboard) {
            await navigator.clipboard.writeText(url);
        }
    };

    const handleUnfollow = async () => {
        if (!agent || !profile?.viewer?.following) return;
        try {
            await agent.deleteFollow(profile.viewer.following);
        } catch (e) {
            console.error('Unfollow failed:', e);
        }
    };

    const seoTitle = profile?.displayName
        ? `${t('profile.details', 'Details')} - ${profile.displayName} - ${APP_NAME}`
        : `${t('profile.details', 'Details')} - @${actor} - ${APP_NAME}`;

    if (isLoading) {
        return (
            <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
                <Spinner />
            </Stack>
        );
    }

    if (error || !profile) {
        return (
            <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
                <AppText color={theme.colors.error}>
                    {t('common.errorLoading', 'Error loading profile')}
                </AppText>
            </Stack>
        );
    }

    const isFollowing = !!profile.viewer?.following;
    const createdAt = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : null;
    const isDesktop = layoutMode === 'desktop';

    // Render the details panel
    const DetailsPanel = () => (
        <View style={[styles.detailsPanel, { backgroundColor: theme.colors.surface }]}>
            {/* Header with close button */}
            <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
                <TouchableOpacity onPress={handleClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Icon name="DismissIcon" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
                <AppText variant="h4" style={{ marginLeft: spacing.md }}>
                    {t('profile.profileDetails', 'Profile Details')}
                </AppText>
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                {/* Avatar and Basic Info */}
                <View style={styles.profileHeader}>
                    <Avatar uri={profile.avatar} size={96} />

                    <Row align="center" gap="xs" style={{ marginTop: spacing.md }}>
                        <AppText variant="h3">{profile.displayName || profile.handle}</AppText>
                    </Row>

                    <AppText variant="body" color={theme.colors.textSecondary} style={{ marginTop: spacing.xs }}>
                        @{profile.handle}
                    </AppText>

                    <AppText variant="body" color={theme.colors.textSecondary} style={{ marginTop: spacing.xs }}>
                        {formatNumber(profile.followersCount || 0)} {t('profile.followers', 'followers')}
                    </AppText>
                </View>

                {/* Action Buttons */}
                <Row justify="center" gap="sm" style={{ marginTop: spacing.lg, marginBottom: spacing.lg }}>
                    {isFollowing && (
                        <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                        >
                            <Icon name="CheckmarkIcon" size={20} color={theme.colors.primary} />
                            <AppText variant="label" style={{ marginTop: spacing.xs }}>
                                {t('profile.following', 'Following')}
                            </AppText>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                        onPress={handleShare}
                    >
                        <Icon name="ShareIcon" size={20} color={theme.colors.textPrimary} />
                        <AppText variant="label" style={{ marginTop: spacing.xs }}>
                            {t('common.share', 'Share')}
                        </AppText>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                        onPress={handleCopyLink}
                    >
                        <Icon name="LinkIcon" size={20} color={theme.colors.textPrimary} />
                        <AppText variant="label" style={{ marginTop: spacing.xs }}>
                            {t('common.copyLink', 'Copy Link')}
                        </AppText>
                    </TouchableOpacity>
                </Row>

                {/* Description */}
                {profile.description && (
                    <View style={[styles.section, { borderColor: theme.colors.border }]}>
                        <AppText variant="body">{profile.description}</AppText>
                    </View>
                )}

                {/* Info Section */}
                <View style={styles.infoSection}>
                    {createdAt && (
                        <AppText variant="caption" color={theme.colors.textSecondary}>
                            {t('profile.createdOn', 'Created on')} {createdAt}
                        </AppText>
                    )}
                </View>

                {/* Settings */}
                <View style={styles.settingsSection}>
                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => setIsMuted(!isMuted)}
                    >
                        <Row align="center" gap="sm" style={{ flex: 1 }}>
                            <Icon name="AlertIcon" size={24} color={theme.colors.textPrimary} />
                            <AppText variant="body">{t('profile.muteNotifications', 'Mute notifications')}</AppText>
                        </Row>
                        <Switch value={isMuted} onValueChange={setIsMuted} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => actor && router.push(`${getProfilePath(actor)}/followers` as any)}
                    >
                        <Row align="center" gap="sm" style={{ flex: 1 }}>
                            <Icon name="PeopleIcon" size={24} color={theme.colors.textPrimary} />
                            <Stack gap="xxs">
                                <AppText variant="body">{t('profile.followers', 'Followers')}</AppText>
                                <AppText variant="caption" color={theme.colors.textSecondary}>
                                    {formatNumber(profile.followersCount || 0)} {t('profile.people', 'people')}
                                </AppText>
                            </Stack>
                        </Row>
                        <Icon name="ChevronRightIcon" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => actor && router.push(`${getProfilePath(actor)}/following` as any)}
                    >
                        <Row align="center" gap="sm" style={{ flex: 1 }}>
                            <Icon name="PeopleIcon" size={24} color={theme.colors.textPrimary} />
                            <Stack gap="xxs">
                                <AppText variant="body">{t('profile.following', 'Following')}</AppText>
                                <AppText variant="caption" color={theme.colors.textSecondary}>
                                    {formatNumber(profile.followsCount || 0)} {t('profile.people', 'people')}
                                </AppText>
                            </Stack>
                        </Row>
                        <Icon name="ChevronRightIcon" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* Danger Zone Actions */}
                <View style={styles.dangerSection}>
                    {isFollowing && (
                        <TouchableOpacity style={styles.dangerRow} onPress={handleUnfollow}>
                            <Icon name="SignOutIcon" size={24} color={theme.colors.error} />
                            <AppText variant="body" color={theme.colors.error} style={{ marginLeft: spacing.sm }}>
                                {t('profile.unfollow', 'Unfollow')}
                            </AppText>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity style={styles.dangerRow}>
                        <Icon name="FlagIcon" size={24} color={theme.colors.error} />
                        <AppText variant="body" color={theme.colors.error} style={{ marginLeft: spacing.sm }}>
                            {t('profile.report', 'Report profile')}
                        </AppText>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </View>
    );

    // Desktop: Side-by-side layout (Profile | Details)
    if (isDesktop) {
        return (
            <View style={styles.desktopContainer}>
                <SeoHead title={seoTitle} />

                {/* Column 2: Profile Content */}
                <View style={[styles.profileColumn, { borderRightColor: theme.colors.border }]}>
                    <ProfileScreen
                        actor={actor!}
                        profile={profile}
                        profileIsLoading={isLoading}
                        headerComponent={
                            <Header
                                title={profile?.handle ?? actor}
                                showBackButton={true}
                                rightActions={[
                                    {
                                        icon: 'information-outline',
                                        onPress: () => { }, // Already on details
                                    }
                                ]}
                            />
                        }
                    />
                </View>

                {/* Column 3: Details Panel */}
                <View style={styles.detailsColumn}>
                    <DetailsPanel />
                </View>
            </View>
        );
    }

    // Mobile: Just the details panel (stack navigation)
    return (
        <Screen noPadding style={{ backgroundColor: theme.colors.background }}>
            <SeoHead title={seoTitle} />
            <DetailsPanel />
        </Screen>
    );
}

const styles = StyleSheet.create({
    desktopContainer: {
        flex: 1,
        flexDirection: 'row',
        height: '100%',
    },
    profileColumn: {
        flex: 1,
        borderRightWidth: 1,
    },
    detailsColumn: {
        width: 380,
    },
    detailsPanel: {
        flex: 1,
        height: '100%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
    },
    content: {
        paddingBottom: spacing.xxl,
    },
    profileHeader: {
        alignItems: 'center',
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.md,
    },
    actionButton: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.md,
        borderWidth: 1,
        minWidth: 100,
    },
    section: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        borderTopWidth: 1,
        borderBottomWidth: 1,
    },
    infoSection: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
    },
    settingsSection: {
        marginTop: spacing.md,
    },
    settingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
    },
    dangerSection: {
        marginTop: spacing.xl,
        paddingTop: spacing.md,
    },
    dangerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
    },
});
