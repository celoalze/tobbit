import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Share, Platform, Animated, useWindowDimensions } from 'react-native';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';

import { Stack, Row, AppText } from '@/design/components';
import { Header } from '@/design/components/header';
import { useSession } from '@/core/state/session';
import { AppBskyActorDefs } from '@atproto/api';
import { Avatar } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { formatNumber } from '@/core/utils/format';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { Icon } from '@/design/components/icons';
import { getProfileUrl } from '@/core/config';

interface ProfileDetailsPanelProps {
    profile: AppBskyActorDefs.ProfileViewDetailed;
    isVisible: boolean;
    onClose: () => void;
}

const PANEL_WIDTH = 380;

/**
 * ProfileDetailsPanel - Sidebar panel for profile details
 * 
 * Refactored to match visual reference (Channel details style)
 */
export const ProfileDetailsPanel = ({ profile, isVisible, onClose }: ProfileDetailsPanelProps) => {
    const theme = useTheme();
    const router = useRouter();
    const { agent } = useSession();
    const { t } = useTranslation();
    const layoutMode = useLayoutMode();

    // Mute notifications state (local for now)
    const [isMuted, setIsMuted] = React.useState(false);

    const { width: windowWidth } = useWindowDimensions();
    const isDesktop = layoutMode === 'desktop' || layoutMode === 'tablet';

    // Width logic: Mobile = 100%, Desktop = Fixed
    const effectivePanelWidth = isDesktop ? PANEL_WIDTH : windowWidth;

    // Animation for mobile slide-in
    const slideAnim = React.useRef(new Animated.Value(effectivePanelWidth)).current;

    React.useEffect(() => {
        if (layoutMode === 'mobile') {
            Animated.timing(slideAnim, {
                toValue: isVisible ? 0 : effectivePanelWidth,
                duration: 250,
                useNativeDriver: true,
            }).start();
        }
    }, [isVisible, slideAnim, layoutMode, effectivePanelWidth]);

    const handleShare = async () => {
        if (!profile) return;
        const url = getProfileUrl(profile.handle);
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
        const url = getProfileUrl(profile.handle);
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

    // Don't render if not visible (for desktop flex layout)
    if (!isVisible) {
        return null;
    }

    const isFollowing = !!profile.viewer?.following;
    const createdAt = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : null;

    // Content for the panel
    const PanelContent = () => (
        <>
            {/* Header with shared component */}
            <Header
                title={t('profile.channelData', 'Channel data')}
                leftActions={[
                    { icon: 'dismiss', onPress: onClose }
                ]}
                withBorder={false}
            />

            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                {/* Avatar and Basic Info */}
                <View style={styles.profileHeader}>
                    <Avatar uri={profile.avatar} size={120} />

                    <Row align="center" gap="xs" style={{ marginTop: spacing.md }}>
                        <AppText variant="h3" style={{ fontWeight: 'bold' }}>
                            {profile.displayName || profile.handle}
                        </AppText>
                    </Row>

                    <AppText variant="body" color={theme.colors.textSecondary} style={{ marginTop: spacing.xs }}>
                        {t('profile.channel', 'Channel')} • {formatNumber(profile.followersCount || 0)} {t('profile.followers', 'followers')}
                    </AppText>
                </View>

                {/* Action Buttons Row */}
                <Row justify="center" gap="sm" style={{ paddingHorizontal: spacing.md, marginTop: spacing.lg, marginBottom: spacing.lg }}>
                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                    >
                        <Icon name={isFollowing ? "check-filled" : "add-filled"} size={24} color={isFollowing ? theme.colors.primary : theme.colors.text} />
                        <AppText variant="label" style={{ marginTop: spacing.xs }}>
                            {isFollowing ? t('profile.following', 'Following') : t('profile.follow', 'Follow')}
                        </AppText>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                        onPress={handleShare}
                    >
                        <Icon name="share-filled" size={24} color={theme.colors.text} />
                        <AppText variant="label" style={{ marginTop: spacing.xs }}>
                            {t('profile.forward', 'Forward')}
                        </AppText>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                        onPress={handleCopyLink}
                    >
                        <Icon name="link-filled" size={24} color={theme.colors.text} />
                        <AppText variant="label" style={{ marginTop: spacing.xs }}>
                            {t('common.copyLink', 'Copy Link')}
                        </AppText>
                    </TouchableOpacity>
                </Row>

                {/* Info Section - Created Date */}
                {createdAt && (
                    <View style={styles.infoSection}>
                        <AppText variant="body" color={theme.colors.textSecondary}>
                            {t('profile.createdOn', 'Created')} {createdAt}
                        </AppText>
                    </View>
                )}

                {/* Mute Section */}
                <View style={styles.section}>
                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => setIsMuted(!isMuted)}
                    >
                        <Row align="center" gap="md" style={{ flex: 1 }}>
                            <Icon name="channel-alert-filled" size={24} color={theme.colors.textSecondary} />
                            <AppText variant="body" style={{ fontSize: 16 }}>{t('profile.muted', 'Muted')}</AppText>
                        </Row>
                        <Switch value={isMuted} onValueChange={setIsMuted} />
                    </TouchableOpacity>
                </View>

                {/* Followers & Following Sections (Restored) */}
                <View style={styles.section}>
                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => {
                            onClose();
                            router.push(`/profile/${profile.handle}/followers`);
                        }}
                    >
                        <Row align="center" gap="md" style={{ flex: 1 }}>
                            <Icon name="group-filled" size={24} color={theme.colors.textSecondary} />
                            <Stack gap="xxs" style={{ flex: 1 }}>
                                <AppText variant="body" style={{ fontSize: 16 }}>{t('profile.followers', 'Followers')}</AppText>
                            </Stack>
                        </Row>
                        <Icon name="chevron-right-filled" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.settingRow}
                        onPress={() => {
                            onClose();
                            router.push(`/profile/${profile.handle}/following`);
                        }}
                    >
                        <Row align="center" gap="md" style={{ flex: 1 }}>
                            <Icon name="person-add-filled" size={24} color={theme.colors.textSecondary} />
                            <Stack gap="xxs" style={{ flex: 1 }}>
                                <AppText variant="body" style={{ fontSize: 16 }}>{t('profile.following', 'Following')}</AppText>
                            </Stack>
                        </Row>
                        <Icon name="chevron-right-filled" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* Danger Actions */}
                <View style={styles.section}>
                    {isFollowing && (
                        <TouchableOpacity style={styles.dangerRow} onPress={handleUnfollow}>
                            <Icon name="sign-out-filled" size={24} color={theme.colors.error} />
                            <AppText variant="body" color={theme.colors.error} style={{ marginLeft: spacing.md, fontSize: 16 }}>
                                {t('profile.unfollow', 'Unfollow')}
                            </AppText>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity style={styles.dangerRow}>
                        <Icon name="thumb-dislike-filled" size={24} color={theme.colors.error} />
                        <AppText variant="body" color={theme.colors.error} style={{ marginLeft: spacing.md, fontSize: 16 }}>
                            {t('profile.reportChannel', 'Report channel')}
                        </AppText>
                    </TouchableOpacity>
                </View>

            </ScrollView>
        </>
    );

    // Desktop: Flex-based panel (pushes content)
    if (isDesktop) {
        return (
            <View
                style={[
                    styles.desktopPanel,
                    {
                        width: PANEL_WIDTH,
                        backgroundColor: theme.colors.background, // Match reference dark background
                        borderLeftWidth: 1,
                        borderLeftColor: theme.colors.border,
                    }
                ]}
            >
                <PanelContent />
            </View>
        );
    }

    // Mobile: Animated overlay
    return (
        <>
            {/* Backdrop */}
            <TouchableOpacity
                style={[styles.backdrop, { backgroundColor: 'rgba(0,0,0,0.5)' }]}
                activeOpacity={1}
                onPress={onClose}
            />

            {/* Sliding panel */}
            <Animated.View
                style={[
                    styles.mobilePanel,
                    {
                        width: effectivePanelWidth,
                        backgroundColor: theme.colors.background,
                        transform: [{ translateX: slideAnim }],
                    }
                ]}
            >
                <PanelContent />
            </Animated.View>
        </>
    );
};

const styles = StyleSheet.create({
    desktopPanel: {
        height: '100%',
    },
    mobilePanel: {
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        zIndex: 101,
        shadowColor: '#000',
        shadowOffset: { width: -2, height: 0 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
    },
    backdrop: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
    },
    // Header style removed as specialized Header component is used
    content: {
        paddingBottom: spacing.xxl,
    },
    profileHeader: {
        alignItems: 'center',
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.md,
    },
    actionButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.md,
        borderWidth: 1,
        aspectRatio: 1.6, // Rectangular shape like reference
    },
    section: {
        marginTop: spacing.lg,
        paddingVertical: spacing.sm,
    },
    infoSection: {
        paddingHorizontal: spacing.lg,
        marginTop: spacing.md,
    },
    settingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
    },
    dangerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
    },
});

export default ProfileDetailsPanel;
