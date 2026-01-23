import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Share, Animated, useWindowDimensions, ActivityIndicator, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';

import { Stack, Row, AppText, Menu, MenuItem } from '@/design/components';
import { Header } from '@/design/components/header';
import { Tabs } from '@/design/components/tabs';
import { useSession } from '@/core/state/session';
import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { AppBskyActorDefs, AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia } from '@atproto/api';
import { Avatar } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { formatNumber } from '@/core/utils/format';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { Icon } from '@/design/components/icons';
import { getProfileUrl } from '@/core/config';
import * as Clipboard from 'expo-clipboard';
import { Grids } from '@/design/components/lists';
import { useRouter } from 'expo-router';
import { SimilarProfiles } from '@/features/profile/components/similar-profiles';
import { StarterPackList } from '@/features/profile/components/starter-pack/StarterPackList';
import { StarterPackFormModal } from '@/features/profile/components/starter-pack/StarterPackFormModal';
import { AddToStarterPacksModal } from '@/features/profile/components/starter-pack/AddToStarterPacksModal';
import { useStarterPackMutations } from '@/features/profile/components/starter-pack/useStarterPacks';
import { parseStarterPackUri } from '@/features/profile/components/starter-pack/utils';

interface ProfileDetailsPanelProps {
    profile: AppBskyActorDefs.ProfileViewDetailed;
    isVisible: boolean;
    onClose: () => void;
}

const PANEL_WIDTH = 380;

const hasImageEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedImages.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedImages.isView((embed as any).media);
    }
    return false;
};

const hasVideoEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedVideo.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedVideo.isView((embed as any).media);
    }
    return false;
};

const getEmbedPreview = (embed: any) => {
    if (!embed) return null;

    let thumb: string | undefined;
    let isVideo = false;
    let isGallery = false;

    const hasImage = (e: any) => AppBskyEmbedImages.isView(e) || (e?.$type === 'app.bsky.embed.images#view');
    const hasVideo = (e: any) => AppBskyEmbedVideo.isView(e) || (e?.$type === 'app.bsky.embed.video#view');
    const hasExternal = (e: any) => AppBskyEmbedExternal.isView(e) || (e?.$type === 'app.bsky.embed.external#view');
    const hasRecordWithMedia = (e: any) => AppBskyEmbedRecordWithMedia.isView(e) || (e?.$type === 'app.bsky.embed.recordWithMedia#view');

    if (hasImage(embed)) {
        thumb = embed.images?.[0]?.thumb;
        if (embed.images?.length > 1) isGallery = true;
    } else if (hasVideo(embed)) {
        thumb = embed.thumbnail;
        isVideo = true;
    } else if (hasExternal(embed)) {
        thumb = embed.external?.thumb;
    } else if (hasRecordWithMedia(embed)) {
        const media = embed.media;
        if (hasImage(media)) {
            thumb = media.images?.[0]?.thumb;
            if (media.images?.length > 1) isGallery = true;
        } else if (hasVideo(media)) {
            thumb = media.thumbnail;
            isVideo = true;
        } else if (hasExternal(media)) {
            thumb = media.external?.thumb;
        }
    }

    if (!thumb) return null;
    return { thumb, isVideo, isGallery };
};

/**
 * ProfileDetailsPanel - Sidebar panel for profile details
 * 
 * Refactored to match visual reference (Channel details style)
 */
export const ProfileDetailsPanel = ({ profile, isVisible, onClose }: ProfileDetailsPanelProps) => {
    const theme = useTheme();
    const { t } = useTranslation();
    const router = useRouter();
    const layoutMode = useLayoutMode();
    const insets = useSafeAreaInsets();
    const [activeTab, setActiveTab] = React.useState('media');
    const { agent, session, api } = useSession();
    const queryClient = useQueryClient();
    const [followOverride, setFollowOverride] = React.useState<boolean | null>(null);
    const [optionsVisible, setOptionsVisible] = React.useState(false);
    const [createStarterPackVisible, setCreateStarterPackVisible] = React.useState(false);
    const [addToStarterPacksVisible, setAddToStarterPacksVisible] = React.useState(false);
    const { createStarterPack } = useStarterPackMutations();

    // Mute notifications state (local for now)
    const [isMuted, setIsMuted] = React.useState(false);

    const { width: windowWidth } = useWindowDimensions();
    const isDesktop = layoutMode === 'desktop' || layoutMode === 'tablet';

    // Width logic: Mobile = 100%, Desktop = Fixed
    const effectivePanelWidth = isDesktop ? PANEL_WIDTH : windowWidth;
    const endReachedGuardRef = React.useRef(0);
    const lastScrollTriggerHeightRef = React.useRef(0);
    const mediaListRef = React.useRef<any>(null);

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

    const handleShare = React.useCallback(async () => {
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
    }, [profile]);

    const handleCopyProfileLink = React.useCallback(async () => {
        const url = getProfileUrl(profile.handle);
        await Clipboard.setStringAsync(url);
    }, [profile.handle]);

    const handleMuteToggle = React.useCallback(() => {
        setIsMuted((prev) => !prev);
    }, []);

    const handleCreateStarterPack = React.useCallback((payload: { name: string; description?: string; feeds?: string[] }) => {
        createStarterPack.mutate(payload, {
            onSuccess: (result) => {
                setCreateStarterPackVisible(false);
                if (result?.uri) {
                    const parsed = parseStarterPackUri(result.uri);
                    const handle = session?.handle || session?.did;
                    if (parsed && handle) {
                        router.push(`/starter-pack/${encodeURIComponent(handle)}/${encodeURIComponent(parsed.rkey)}`);
                    } else {
                        router.push(`/starter-pack/${encodeURIComponent(result.uri)}`);
                    }
                }
            },
        });
    }, [createStarterPack, router, session?.did, session?.handle]);


    const isCurrentUser = session?.did === profile.did;
    const isFollowing = followOverride ?? !!profile.viewer?.following;
    const description = profile.description;
    const handle = profile.handle;

    const {
        data: mediaData,
        isLoading: mediaLoading,
        isFetchingNextPage: mediaFetchingNext,
        fetchNextPage: mediaFetchNext,
        hasNextPage: mediaHasNext,
    } = useInfiniteQuery<{ items: AppBskyFeedDefs.FeedViewPost[]; cursor?: string }, Error>({
        queryKey: ['profile-media', profile.did],
        enabled: activeTab === 'media' && !!api,
        initialPageParam: undefined,
        queryFn: async ({ pageParam }) => {
            if (!api) return { items: [], cursor: undefined };
            const res = await api.getAuthorFeed({
                actor: profile.did,
                limit: 30,
                cursor: pageParam,
                filter: 'posts_no_replies' as any,
            });
            if (!res.success) throw new Error('Failed to fetch author media');
            const feed = res.data.feed.filter(item =>
                !item.reason &&
                !item.reply &&
                (hasImageEmbed(item.post.embed) || hasVideoEmbed(item.post.embed))
            );
            return { items: feed, cursor: res.data.cursor };
        },
        getNextPageParam: (lastPage) => lastPage.cursor,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    const mediaItems = React.useMemo(() => mediaData?.pages.flatMap(page => page.items) ?? [], [mediaData?.pages]);

    const renderMediaItem = React.useCallback(({ item }: { item: AppBskyFeedDefs.FeedViewPost }) => {
        const preview = getEmbedPreview(item.post.embed);
        if (!preview?.thumb) {
            return <View style={styles.mediaPlaceholder} />;
        }

        return (
            <Grids.Item
                variant="cover"
                source={{ uri: preview.thumb }}
                recyclingKey={item.post.uri}
                icon={preview.isVideo ? 'play-filled' : (preview.isGallery ? 'image-multiple-filled' : undefined)}
                onPress={() => router.push(`/post/${encodeURIComponent(item.post.uri)}`)}
            />
        );
    }, [router]);

    const followMutation = useMutation({
        mutationFn: async ({ did }: { did: string }) => {
            if (!agent) throw new Error('Usuário não autenticado');
            return await agent.follow(did);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['profile', profile.did] });
            setFollowOverride(true);
        },
        onError: (error) => {
            console.error('Erro no follow:', error);
        },
    });

    const unfollowMutation = useMutation({
        mutationFn: async ({ uri }: { uri: string }) => {
            if (!agent) throw new Error('Usuário não autenticado');
            return await agent.deleteFollow(uri);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['profile', profile.did] });
            setFollowOverride(false);
        },
        onError: (error) => {
            console.error('Erro no unfollow:', error);
        },
    });

    const handleFollowToggle = React.useCallback(() => {
        if (isCurrentUser || followMutation.isPending || unfollowMutation.isPending) return;
        if (isFollowing) {
            const uri = profile.viewer?.following;
            if (!uri) return;
            unfollowMutation.mutate({ uri });
        } else {
            followMutation.mutate({ did: profile.did });
        }
    }, [
        isCurrentUser,
        followMutation,
        unfollowMutation,
        isFollowing,
        profile.viewer?.following,
        profile.did,
    ]);

    const tabsConfig = React.useMemo(() => ([
        { id: 'media', label: t('profile.media', 'Media') },
        { id: 'lists', label: t('profile.lists', 'Lists') },
        { id: 'starter-packs', label: t('profile.starterPacks', 'Starter Packs') },
        { id: 'similar-channels', label: t('profile.similarChannels', 'Similar Profiles') },
    ]), [t]);

    const mediaListEmpty = React.useMemo(() => {
        if (mediaLoading) {
            return (
                <View style={styles.mediaState}>
                    <ActivityIndicator />
                </View>
            );
        }
        return (
            <View style={styles.mediaState}>
                <AppText variant="body" color={theme.colors.textSecondary}>
                    {t('profile.noMedia', 'Sem mídias')}
                </AppText>
            </View>
        );
    }, [mediaLoading, t, theme.colors.textSecondary]);

    const mediaListFooter = React.useMemo(() => {
        if (!mediaHasNext && !mediaFetchingNext) return null;
        return (
            <View style={styles.mediaFooter}>
                {mediaFetchingNext && <ActivityIndicator />}
            </View>
        );
    }, [mediaHasNext, mediaFetchingNext]);

    const mediaListContentStyle = React.useMemo(() => ({
        paddingBottom: spacing.xxl + insets.bottom,
    }), [insets.bottom]);

    // Content for the panel
    const headerContent = React.useMemo(() => (
        <ProfileDetailsHeader
            profile={profile}
            isCurrentUser={isCurrentUser}
            isFollowing={isFollowing}
            isMuted={isMuted}
            followDisabled={followMutation.isPending || unfollowMutation.isPending}
            onFollowToggle={handleFollowToggle}
            onMuteToggle={handleMuteToggle}
            onShare={handleShare}
            onClose={onClose}
            optionsVisible={optionsVisible}
            setOptionsVisible={setOptionsVisible}
            onCopyProfileLink={handleCopyProfileLink}
            tabs={tabsConfig}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onEditProfile={() => router.push('/profile/edit')}
        />
    ), [
        activeTab,
        isCurrentUser,
        isFollowing,
        isMuted,
        followMutation.isPending,
        unfollowMutation.isPending,
        handleFollowToggle,
        handleMuteToggle,
        handleShare,
        handleCopyProfileLink,
        optionsVisible,
        onClose,
        profile,
        tabsConfig,
        router,
    ]);

    const scrollContentStyle = React.useMemo(() => ([
        styles.content,
        { paddingBottom: spacing.xxl + insets.bottom }
    ]), [insets.bottom]);

    const handleMediaEndReached = React.useCallback(() => {
        const now = Date.now();
        if (now - endReachedGuardRef.current < 800) return;
        endReachedGuardRef.current = now;
        if (mediaHasNext && !mediaFetchingNext) {
            mediaFetchNext();
        }
    }, [mediaHasNext, mediaFetchingNext, mediaFetchNext]);

    const handleMediaScroll = React.useCallback((event: any) => {
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent || {};
        if (!contentOffset || !contentSize || !layoutMeasurement) return;

        const distanceFromEnd = contentSize.height - (contentOffset.y + layoutMeasurement.height);
        if (distanceFromEnd > 400) return;
        if (!mediaHasNext || mediaFetchingNext) return;

        if (contentSize.height <= lastScrollTriggerHeightRef.current + 200) return;
        lastScrollTriggerHeightRef.current = contentSize.height;
        mediaFetchNext();
    }, [mediaHasNext, mediaFetchingNext, mediaFetchNext]);

    const modals = (
        <>
            <StarterPackFormModal
                visible={createStarterPackVisible}
                onDismiss={() => setCreateStarterPackVisible(false)}
                onSubmit={handleCreateStarterPack}
                isSubmitting={createStarterPack.isPending}
            />
            <AddToStarterPacksModal
                visible={addToStarterPacksVisible}
                onDismiss={() => setAddToStarterPacksVisible(false)}
                targetDid={profile.did}
                targetDisplayName={profile.displayName || profile.handle}
            />
        </>
    );

    const panelContent = (
        <View style={{ flex: 1 }}>
            {activeTab === 'media' ? (
                <Grids
                    ref={mediaListRef}
                    data={mediaItems}
                    renderItem={renderMediaItem}
                    numColumns={3}
                    onEndReached={handleMediaEndReached}
                    onEndReachedThreshold={0.5}
                    onScroll={handleMediaScroll}
                    scrollEventThrottle={16}
                    keyExtractor={(item) => item.post.uri}
                    ListHeaderComponent={headerContent}
                    ListEmptyComponent={mediaListEmpty}
                    ListFooterComponent={mediaListFooter}
                    contentContainerStyle={mediaListContentStyle}
                    showsVerticalScrollIndicator={false}
                    maintainVisibleContentPosition={{
                        minIndexForVisible: 0,
                        autoscrollToTopThreshold: undefined,
                    }}
                />
            ) : (
                <ScrollView
                    contentContainerStyle={scrollContentStyle}
                    showsVerticalScrollIndicator={false}
                >
                    {headerContent}
                    {activeTab === 'similar-channels' && (
                        <SimilarProfiles did={profile.did} />
                    )}
                    {activeTab === 'starter-packs' && (
                        <StarterPackList
                            actor={profile.did}
                            isOwner={isCurrentUser}
                            onOpenPack={(routeOrUri) => {
                                if (routeOrUri.startsWith('/starter-pack/')) {
                                    router.push(routeOrUri);
                                } else {
                                    router.push(`/starter-pack/${encodeURIComponent(routeOrUri)}`);
                                }
                            }}
                            onCreatePress={isCurrentUser ? () => setCreateStarterPackVisible(true) : undefined}
                        />
                    )}
                </ScrollView>
            )}
        </View>
    );

    // Don't render if not visible (for desktop flex layout)
    if (!isVisible) {
        return null;
    }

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
                {panelContent}
                {modals}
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
                        paddingTop: insets.top,
                        paddingBottom: insets.bottom,
                        transform: [{ translateX: slideAnim }],
                    }
                ]}
            >
                {panelContent}
            </Animated.View>
            {modals}
        </>
    );
};

const ProfileDetailsHeader = React.memo(({
    profile,
    isCurrentUser,
    isFollowing,
    isMuted,
    followDisabled,
    onFollowToggle,
    onMuteToggle,
    onShare,
    onClose,
    optionsVisible,
    setOptionsVisible,
    onCopyProfileLink,
    tabs,
    activeTab,
    onChangeTab,
    onEditProfile,
}: {
    profile: AppBskyActorDefs.ProfileViewDetailed;
    isCurrentUser: boolean;
    isFollowing: boolean;
    isMuted: boolean;
    followDisabled: boolean;
    onFollowToggle: () => void;
    onMuteToggle: () => void;
    onShare: () => void;
    onClose: () => void;
    optionsVisible: boolean;
    setOptionsVisible: (next: boolean) => void;
    onCopyProfileLink: () => void;
    tabs: { id: string; label: string }[];
    activeTab: string;
    onChangeTab: (id: string) => void;
    onEditProfile: () => void;
}) => {
    const theme = useTheme();
    const { t } = useTranslation();
    const description = profile.description;
    const handle = profile.handle;
    const createdAt = profile.createdAt
        ? new Date(profile.createdAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
        : null;
    const [isDescriptionExpanded, setIsDescriptionExpanded] = React.useState(false);
    const [descriptionLineCount, setDescriptionLineCount] = React.useState(0);
    const shouldShowMore = !!description && (
        Platform.OS === 'web'
            ? description.length > 140
            : descriptionLineCount > 3
    );

    return (
        <>
            <Header
                leftActions={[
                    { icon: 'dismiss', onPress: onClose }
                ]}
                withBorder={false}
            />
            <View style={styles.profileHeader}>
                <Avatar uri={profile.avatar} size={120} />

                <Row align="center" gap="xs" style={{ marginTop: spacing.md }}>
                    <AppText variant="h3" style={{ fontWeight: 'bold' }}>
                        {profile.displayName || profile.handle}
                    </AppText>
                </Row>
                {handle && (
                    <AppText variant="body" color={theme.colors.textSecondary} style={{ marginTop: spacing.xs }}>
                        @{handle}
                    </AppText>
                )}

                <AppText variant="body" color={theme.colors.textSecondary} style={{ marginTop: spacing.xs }}>
                    {formatNumber(profile.followersCount || 0)} {t('profile.followers', 'followers')}
                </AppText>
            </View>

            <Row justify="space-between" style={{ width: '100%', paddingHorizontal: spacing.lg }}>
                {isCurrentUser ? (
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={onEditProfile}
                    >
                        <Icon name="edit" size={24} color={theme.colors.textSecondary} />
                        <AppText numberOfLines={1} variant="label" style={{ marginTop: spacing.xs, color: theme.colors.textSecondary }}>
                            {t('profile.editProfile', 'Edit profile')}
                        </AppText>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        style={[styles.actionButton, followDisabled && { opacity: 0.5 }]}
                        disabled={followDisabled}
                        onPress={onFollowToggle}
                    >
                        <Icon name={isFollowing ? "check" : "add-filled"} size={24} color={isFollowing ? theme.colors.primary : theme.colors.textSecondary} />
                        <AppText numberOfLines={1} variant="label" style={{ marginTop: spacing.xs, color: isFollowing ? theme.colors.primary : theme.colors.textSecondary }}>
                            {isFollowing ? t('profile.following', 'Following') : t('profile.follow', 'Follow')}
                        </AppText>
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={onMuteToggle}
                >
                    <Icon
                        name={isMuted ? "speaker-mute-filled" : "speaker-mute"}
                        size={24}
                        color={isMuted ? theme.colors.primary : theme.colors.textSecondary}
                    />
                    <AppText numberOfLines={1} variant="label" style={{ marginTop: spacing.xs, color: isMuted ? theme.colors.primary : theme.colors.textSecondary }}>
                        {t('profile.muted', 'Muted')}
                    </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={onShare}
                >
                    <Icon name="arrow-forward" size={24} color={theme.colors.textSecondary} />
                    <AppText numberOfLines={1} variant="label" style={{ marginTop: spacing.xs, color: theme.colors.textSecondary }}>
                        {t('profile.forward', 'Forward')}
                    </AppText>
                </TouchableOpacity>

                <Menu
                    visible={optionsVisible}
                    onDismiss={() => setOptionsVisible(false)}
                    anchor={
                        <TouchableOpacity
                            style={styles.actionButton}
                            onPress={() => setOptionsVisible(true)}
                        >
                            <Icon name="more-horizontal" size={24} color={theme.colors.textSecondary} />
                            <AppText numberOfLines={1} variant="label" style={{ marginTop: spacing.xs, color: theme.colors.textSecondary }}>
                                {t('common.options', 'Options')}
                            </AppText>
                        </TouchableOpacity>
                    }
                >
                    <MenuItem
                        title={t('profile.copyProfileLink', 'Copiar link do perfil')}
                        leadingIcon="clipboard-link"
                        onPress={() => {
                            void onCopyProfileLink();
                            setOptionsVisible(false);
                        }}
                    />
                    <MenuItem
                        title={t('profile.addToLists', 'Adicionar às listas')}
                        leadingIcon="list"
                        onPress={() => {
                            console.log('Add to lists');
                            setOptionsVisible(false);
                        }}
                    />
                    <MenuItem
                        title={t('profile.addToStarterPacks', 'Adicionar a pacotes iniciais')}
                        leadingIcon="gift"
                        onPress={() => {
                            setAddToStarterPacksVisible(true);
                            setOptionsVisible(false);
                        }}
                    />
                    <MenuItem
                        title={t('profile.muteAccount', 'Silenciar conta')}
                        leadingIcon="speaker-mute"
                        onPress={() => {
                            onMuteToggle();
                            setOptionsVisible(false);
                        }}
                    />
                    <MenuItem
                        title={t('profile.blockAccount', 'Bloquear conta')}
                        leadingIcon="block"
                        onPress={() => {
                            console.log('Block account');
                            setOptionsVisible(false);
                        }}
                    />
                    <MenuItem
                        title={t('profile.reportAccount', 'Reportar conta')}
                        leadingIcon="flag"
                        onPress={() => {
                            console.log('Report account');
                            setOptionsVisible(false);
                        }}
                    />
                </Menu>
            </Row>

            {(description || createdAt) && (
                <View style={styles.section}>
                    {description && (
                        <View style={styles.infoRow}>
                            <Icon name="info" size={20} color={theme.colors.textSecondary} />
                            <Stack gap="xxs" style={{ flex: 1, marginLeft: spacing.xs }}>
                                <AppText
                                    variant="body"
                                    color={theme.colors.textSecondary}
                                    numberOfLines={isDescriptionExpanded ? undefined : 3}
                                    onTextLayout={(event) => {
                                        if (descriptionLineCount) return;
                                        setDescriptionLineCount(event.nativeEvent.lines.length);
                                    }}
                                >
                                    {description}
                                </AppText>
                                {!isDescriptionExpanded && shouldShowMore && (
                                    <TouchableOpacity onPress={() => setIsDescriptionExpanded(true)}>
                                        <AppText variant="body" color={theme.colors.primary}>
                                            ver mais
                                        </AppText>
                                    </TouchableOpacity>
                                )}
                            </Stack>
                        </View>
                    )}
                    {createdAt && (
                        <View style={styles.infoRow}>
                            <Icon name="calendar-ltr" size={20} color={theme.colors.textSecondary} />
                            <Stack gap="xxs" style={{ flex: 1, marginLeft: spacing.xs }}>
                                <AppText variant="body" color={theme.colors.textSecondary}>
                                    {t('profile.createdOn', 'Criado em')} {createdAt}
                                </AppText>
                            </Stack>
                        </View>
                    )}
                </View>
            )}

            <View style={styles.section}>
                <Tabs
                    tabs={tabs}
                    value={activeTab}
                    onChange={onChangeTab}
                    variant="secondary"
                    scrollable
                    draggable
                />
            </View>
        </>
    );
});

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
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xs,
    },
    section: {
        paddingVertical: spacing.sm,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
    },
    mediaHeader: {
        paddingBottom: spacing.sm,
    },
    mediaState: {
        paddingVertical: spacing.lg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mediaFooter: {
        paddingVertical: spacing.lg,
        minHeight: 72,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mediaPlaceholder: {
        flex: 1,
        aspectRatio: 1,
        backgroundColor: '#1a1a1a',
    },
});

export default ProfileDetailsPanel;
