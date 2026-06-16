import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { View, TouchableOpacity, ViewStyle, Linking, useWindowDimensions, Share, ScrollView, Platform, Alert } from 'react-native';
import { useTheme } from '@/design/theme';
import { Image } from 'expo-image';
import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedRecord, AppBskyEmbedRecordWithMedia, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedGallery } from '@atproto/api';
import { useRouter, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TFunction } from 'i18next';
import * as Clipboard from 'expo-clipboard';

// New Import
import { PostEmbed } from './PostEmbed';
import { SendPostBottomSheet } from './SendPostBottomSheet';

import UniversalVideoPlayer from '@/core/utils/VideoPlayer';
import { RichTextRenderer } from '@/core/utils/RichTextRenderer';

import { Avatar } from '@/design/components/icons';
import { formatNumber } from '@/core/utils/format';
import { useSession } from '@/core/state/session';
import { useBookmarks } from '@/core/hooks/useBookmarks';
import { useRepost } from '@/core/hooks/useRepost';
import { useAuthModal } from '@/core/state/auth-modal';
import { AppText, Row, Menu, MenuItem, BottomSheet, BottomSheetItem, useSnackbar } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { extractPostId, getPostPath, getPostUrl, getProfilePath } from '@/core/config';
import { useLightbox } from '@/features/lightbox';
import { useComposer } from '@/core/contexts/ComposerContext';


// --- Sub-components for Embeds (Consolidated) ---

// 1. EmbedImages
const EmbedImages = React.memo(({ images, fullHeight, priority = 'normal', onLongPress }: { images: any[], fullHeight?: boolean, priority?: 'high' | 'normal' | 'low', onLongPress?: () => void }) => {
    const count = images.length;
    const { openLightbox } = useLightbox();
    const theme = useTheme();
    const { t } = useTranslation();
    const { width: windowWidth } = useWindowDimensions();

    const [activeIndex, setActiveIndex] = useState(0);
    const [isMouseDown, setIsMouseDown] = useState(false);

    const isDragging = useRef(false);
    const startX = useRef(0);
    const scrollLeft = useRef(0);
    const hasDragged = useRef(false);
    const scrollViewRef = useRef<ScrollView>(null);
    const currentScrollX = useRef(0);

    const handlePress = useCallback((index: number) => {
        if (Platform.OS === 'web' && hasDragged.current) {
            return;
        }
        openLightbox(
            images.map(img => ({
                type: 'image',
                uri: img.fullsize,
                aspectRatio: img.aspectRatio ? img.aspectRatio.width / img.aspectRatio.height : undefined
            })),
            index
        );
    }, [images, openLightbox]);

    const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
        if (!isDragging.current) return;
        const pageX = e.pageX || e.clientX;
        const dist = pageX - startX.current;
        
        if (Math.abs(dist) > 10) {
            hasDragged.current = true;
        }
        
        if (scrollViewRef.current) {
            scrollViewRef.current.scrollTo({
                x: scrollLeft.current - dist,
                animated: false
            });
        }
    }, []);

    const handleGlobalMouseUp = useCallback(() => {
        isDragging.current = false;
        setIsMouseDown(false);
        if (Platform.OS === 'web') {
            window.removeEventListener('mousemove', handleGlobalMouseMove);
            window.removeEventListener('mouseup', handleGlobalMouseUp);
        }
        setTimeout(() => {
            hasDragged.current = false;
        }, 50);
    }, [handleGlobalMouseMove]);

    const handleMouseDown = useCallback((e: any) => {
        if (Platform.OS !== 'web') return;
        isDragging.current = true;
        hasDragged.current = false;
        setIsMouseDown(true);
        const pageX = e.nativeEvent.pageX || e.nativeEvent.clientX;
        startX.current = pageX;
        scrollLeft.current = currentScrollX.current;
        
        window.addEventListener('mousemove', handleGlobalMouseMove);
        window.addEventListener('mouseup', handleGlobalMouseUp);
    }, [handleGlobalMouseMove, handleGlobalMouseUp]);

    useEffect(() => {
        return () => {
            if (Platform.OS === 'web') {
                window.removeEventListener('mousemove', handleGlobalMouseMove);
                window.removeEventListener('mouseup', handleGlobalMouseUp);
            }
        };
    }, [handleGlobalMouseMove, handleGlobalMouseUp]);

    const renderImage = (uri: string, style: any, index: number, isCarousel?: boolean, contentFitVal?: 'cover' | 'contain') => (
        <TouchableOpacity
            activeOpacity={0.9}
            style={[
                style, 
                { overflow: 'hidden', borderRadius: radius.lg },
                isCarousel && Platform.OS === 'web' ? { cursor: isMouseDown ? 'grabbing' : 'grab' } as any : {}
            ]}
            onPress={() => handlePress(index)}
            onLongPress={onLongPress}
            accessibilityLabel={t('media.imageIndex', { index: index + 1, total: count })}
            accessibilityRole="button"
        >
            <Image
                source={{ uri }}
                style={[
                    { width: '100%', height: '100%', borderRadius: radius.lg, overflow: 'hidden' },
                    Platform.OS === 'web' ? {
                        userSelect: 'none',
                        WebkitUserDrag: 'none',
                    } as any : {}
                ]}
                contentFit={contentFitVal || "cover"}
                transition={200}
                cachePolicy="memory-disk"
                priority={priority}
                recyclingKey={uri}
                {...({
                    draggable: false,
                    onDragStart: (e: any) => e.preventDefault(),
                } as any)}
            />
        </TouchableOpacity>
    );

    const getDisplayUri = (img: any) => img.thumb || img.thumbnail || img.fullsize;

    if (count === 0) return null;

    // Single Image
    if (count === 1) {
        const aspectRatio = images[0].aspectRatio?.width && images[0].aspectRatio?.height
            ? images[0].aspectRatio.width / images[0].aspectRatio.height
            : 16 / 9;

        return (
            <View style={{
                width: '100%',
                aspectRatio: fullHeight ? undefined : aspectRatio,
                height: fullHeight ? 300 : undefined,
                borderRadius: radius.lg,
                overflow: 'hidden',
                backgroundColor: theme.colors.surface,
            }}>
                {renderImage(getDisplayUri(images[0]), { width: '100%', height: '100%' }, 0, false, "cover")}
            </View>
        );
    }

    // Grid Layouts for 2, 3, or 4 images (strict 1:1 aspect ratio for each image slot)
    if (count === 2) {
        return (
            <View style={{ width: '100%', aspectRatio: 2 }}>
                <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                    {renderImage(getDisplayUri(images[0]), { flex: 1, height: '100%' }, 0)}
                    {renderImage(getDisplayUri(images[1]), { flex: 1, height: '100%' }, 1)}
                </View>
            </View>
        );
    }

    if (count === 3) {
        return (
            <View style={{ width: '100%', aspectRatio: 1.5 }}>
                <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                    {renderImage(getDisplayUri(images[0]), { flex: 2, height: '100%' }, 0)}
                    <View style={{ flex: 1, flexDirection: 'column', gap: spacing.xxs }}>
                        {renderImage(getDisplayUri(images[1]), { flex: 1, width: '100%', height: '100%' }, 1)}
                        {renderImage(getDisplayUri(images[2]), { flex: 1, width: '100%', height: '100%' }, 2)}
                    </View>
                </View>
            </View>
        );
    }

    if (count === 4) {
        return (
            <View style={{ width: '100%', aspectRatio: 1 }}>
                <View style={{ flex: 1, flexDirection: 'column', gap: spacing.xxs }}>
                    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                        {renderImage(getDisplayUri(images[0]), { flex: 1, height: '100%' }, 0)}
                        {renderImage(getDisplayUri(images[1]), { flex: 1, height: '100%' }, 1)}
                    </View>
                    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                        {renderImage(getDisplayUri(images[2]), { flex: 1, height: '100%' }, 2)}
                        {renderImage(getDisplayUri(images[3]), { flex: 1, height: '100%' }, 3)}
                    </View>
                </View>
            </View>
        );
    }

    // Carousel Layout for 5 or more images
    const isDesktop = windowWidth > 768;
    const containerWidth = isDesktop ? (600 - spacing.sm * 2) : (windowWidth - spacing.sm * 2);
    const cardWidth = containerWidth * 0.75;
    const gap = spacing.xs;

    const firstImg = images[0];
    const firstImgRatio = firstImg?.aspectRatio?.width && firstImg?.aspectRatio?.height
        ? firstImg.aspectRatio.width / firstImg.aspectRatio.height
        : 1;
    // Clamped between 0.8 for portrait and 1.5 for landscape
    const unifiedRatio = Math.max(0.8, Math.min(firstImgRatio, 1.5));
    const cardHeight = cardWidth / unifiedRatio;

    const handleScroll = (event: any) => {
        const contentOffset = event.nativeEvent.contentOffset.x;
        currentScrollX.current = contentOffset;
        const index = Math.round(contentOffset / (cardWidth + gap));
        if (index >= 0 && index < count && index !== activeIndex) {
            setActiveIndex(index);
        }
    };

    return (
        <View 
            style={{ alignSelf: 'stretch', position: 'relative' }}
            {...({
                onDragStart: (e: any) => e.preventDefault(),
            } as any)}
        >
            <ScrollView
                ref={scrollViewRef}
                horizontal={true}
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={cardWidth + gap}
                snapToAlignment="start"
                scrollEventThrottle={16}
                onScroll={handleScroll}
                contentContainerStyle={{ paddingRight: spacing.sm }}
                {...({
                    onMouseDown: handleMouseDown,
                    onDragStart: (e: any) => e.preventDefault(),
                } as any)}
                style={[Platform.OS === 'web' ? { cursor: isMouseDown ? 'grabbing' : 'grab' } as any : {}]}
            >
                {images.map((img, i) => (
                    <View
                        key={i}
                        style={{
                            width: cardWidth,
                            height: cardHeight,
                            borderRadius: radius.lg,
                            overflow: 'hidden',
                            marginRight: i === count - 1 ? 0 : gap,
                        }}
                    >
                        {renderImage(getDisplayUri(img), { width: '100%', height: '100%' }, i, true)}
                    </View>
                ))}
            </ScrollView>

            {/* Dynamic floating page indicator pill */}
            <View
                style={{
                    position: 'absolute',
                    top: spacing.xs,
                    right: spacing.xs,
                    backgroundColor: theme.colors.scrim,
                    paddingHorizontal: spacing.xs,
                    paddingVertical: spacing.xxs,
                    borderRadius: radius.full,
                }}
                pointerEvents="none"
            >
                <AppText
                    style={{
                        color: 'white',
                        fontSize: fontSize.xs,
                        fontWeight: '600',
                    }}
                >
                    {`${activeIndex + 1}/${count}`}
                </AppText>
            </View>
        </View>
    );
});

const formatTimeAgo = (timestamp: string, t: TFunction) => {
    const date = new Date(timestamp);
    const now = Date.now();
    const diff = (now - date.getTime()) / 1000;
    
    if (diff < 60) {
        const seconds = Math.max(1, Math.floor(diff));
        return t(seconds === 1 ? 'time.sec_ago_one' : 'time.sec_ago_other', { count: seconds });
    }
    if (diff < 3600) {
        const minutes = Math.floor(diff / 60);
        return t(minutes === 1 ? 'time.min_ago_one' : 'time.min_ago_other', { count: minutes });
    }
    if (diff < 86400) {
        const hours = Math.floor(diff / 3600);
        return t(hours === 1 ? 'time.hour_ago_one' : 'time.hour_ago_other', { count: hours });
    }
    if (diff < 604800) {
        const days = Math.floor(diff / 86400);
        return t(days === 1 ? 'time.day_ago_one' : 'time.day_ago_other', { count: days });
    }
    if (diff < 31536000) {
        const weeks = Math.floor(diff / 604800);
        return t(weeks === 1 ? 'time.week_ago_one' : 'time.week_ago_other', { count: weeks });
    }
    const years = Math.floor(diff / 31536000);
    return t(years === 1 ? 'time.year_ago_one' : 'time.year_ago_other', { count: years });
};

// 2. EmbedVideo
const EmbedVideo = React.memo(({ video, fullHeight, isActive }: { video: AppBskyEmbedVideo.View, fullHeight?: boolean, isActive?: boolean }) => {
    const aspectRatio = (video.aspectRatio?.width || 16) / (video.aspectRatio?.height || 9);

    return (
        <View style={{
            width: '100%',
            aspectRatio: fullHeight ? undefined : aspectRatio,
            height: fullHeight ? 300 : undefined,
            borderRadius: radius.md,
            overflow: 'hidden',
        }}>
            <UniversalVideoPlayer
                videoUrl={video.playlist}
                isActive={isActive}
            />
        </View>
    );
});

// 3. EmbedExternal -> Replaced by logic in renderEmbed using PostEmbed
// Keeping helper to extract data if needed, or just inline in renderEmbed.

/* PostEmbed replaces EmbedRecord and ReplyPreview */


// --- Post Action Button Component ---
interface PostActionButtonProps {
    icon: IconName;
    count?: number;
    onPress?: () => void;
    isActive?: boolean;
    activeColor?: string;
    defaultColor?: string;
    accessibilityLabel?: string;
    accessibilityRole?: 'button' | 'image' | 'link' | 'none' | 'search' | 'text' | 'checkbox' | 'radio' | 'tab' | 'header';
}

const PostActionButton = React.memo(({
    icon,
    count,
    onPress,
    isActive = false,
    activeColor,
    defaultColor,
    accessibilityLabel,
    accessibilityRole = 'button',
}: PostActionButtonProps) => {
    const theme = useTheme();
    const color = isActive ? (activeColor || theme.colors.primary) : (defaultColor || theme.colors.textPrimary);

    return (
        <TouchableOpacity
            onPress={onPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4, // consistent gap between icon and text
                padding: spacing.xs, // standard padding for all buttons (reduced)
            }}
            accessibilityLabel={accessibilityLabel}
            accessibilityRole={accessibilityRole}
        >
            <Icon
                name={icon}
                size={20}
                color={color}
            />
            {count !== undefined && count > 0 && (
                <AppText variant="caption" style={{ color: color, fontSize: fontSize.xs }}>
                    {formatNumber(count)}
                </AppText>
            )}
        </TouchableOpacity>
    );
});

PostActionButton.displayName = 'PostActionButton';

// --- Main PostCard Component ---

interface PostCardProps {
    item: AppBskyFeedDefs.FeedViewPost & { _layout?: { aspectRatio: number } };
    onPost?: () => void;
    style?: ViewStyle;
    isActive?: boolean;
    showBottomDivider?: boolean;
    priority?: 'high' | 'normal' | 'low';
}

const PostCard = ({ item, onPost, style, isActive, showBottomDivider, priority = 'normal' }: PostCardProps) => {
    const { t } = useTranslation();
    const { agent, session } = useSession();
    const theme = useTheme();
    const { openModal } = useAuthModal();
    const router = useRouter();
    const pathname = usePathname();
    const { openReply } = useComposer();
    const { showSnackbar } = useSnackbar();

    const [menuVisible, setMenuVisible] = useState(false);
    const [menuCoords, setMenuCoords] = useState<{ x: number; y: number } | null>(null);
    const [isTranslated, setIsTranslated] = useState(false);
    const [translatedText, setTranslatedText] = useState('');
    const [isTranslating, setIsTranslating] = useState(false);
    const [isDeleted, setIsDeleted] = useState(false);
    const [sendBottomSheetVisible, setSendBottomSheetVisible] = useState(false);

    const { post, reason } = item || {};
    if (!post || isDeleted) return null;


    const { record, author, likeCount, replyCount, repostCount, bookmarkCount, indexedAt } = post as any;
    const displayName = author.displayName || author.handle;
    const avatarUri = author.avatar || '';
    const postId = useMemo(() => extractPostId(post.uri), [post.uri]);
    const isRepost = AppBskyFeedDefs.isReasonRepost(reason);
    const repostBy = isRepost ? (reason as AppBskyFeedDefs.ReasonRepost).by : null;
    const repostIndexedAt = (isRepost && (reason as any)?.indexedAt) ? (reason as any).indexedAt : indexedAt;

    const [isLiked, setIsLiked] = useState(!!post.viewer?.like);
    const [totalLikes, setTotalLikes] = useState(likeCount || 0);
    const { toggleBookmark } = useBookmarks();
    const [isBookmarked, setIsBookmarked] = useState(!!post.viewer?.bookmarked);
    const [totalBookmarks, setTotalBookmarks] = useState(bookmarkCount || 0);
    const { toggleRepost, isLoading: isRepostLoading } = useRepost();
    const [isReposted, setIsReposted] = useState(!!post.viewer?.repost);
    const [repostCountVal, setRepostCountVal] = useState(repostCount || 0);

    useEffect(() => {
        setIsLiked(!!post.viewer?.like);
    }, [post.uri, post.viewer?.like]);

    useEffect(() => {
        setTotalLikes(likeCount || 0);
    }, [post.uri, likeCount]);

    useEffect(() => {
        setIsBookmarked(!!post.viewer?.bookmarked);
    }, [post.uri, post.viewer?.bookmarked]);

    useEffect(() => {
        setTotalBookmarks(bookmarkCount || 0);
    }, [post.uri, bookmarkCount]);

    useEffect(() => {
        setIsReposted(!!post.viewer?.repost);
    }, [post.uri, post.viewer?.repost]);

    useEffect(() => {
        setRepostCountVal(repostCount || 0);
    }, [post.uri, repostCount]);

    const navigateToPostByUri = useCallback((uri: string, handle?: string) => {
        const targetPostId = extractPostId(uri);
        if (handle && targetPostId) {
            let path = getPostPath(handle, targetPostId);
            const normalized = pathname.replace(/\/\([^/]+\)/g, '');
            if (normalized.startsWith('/@') || normalized.startsWith('/profile/')) {
                const segments = normalized.split('/').filter(Boolean);
                const currentActor = segments[0];
                const resolvedActor = currentActor === 'profile' ? segments[1] : currentActor;
                const cleanedActor = resolvedActor.startsWith('@') ? resolvedActor.slice(1) : resolvedActor;
                path = `${path}?fromProfile=${encodeURIComponent(cleanedActor)}`;
            }
            router.push(path as any);
            return;
        }
        router.push(`/post/${encodeURIComponent(uri)}` as any);
    }, [router, pathname]);

    const navigateToPost = useCallback(() => {
        navigateToPostByUri(post.uri, author?.handle);
    }, [navigateToPostByUri, post.uri, author?.handle]);

    const navigateToProfile = useCallback(() => {
        router.push(getProfilePath(author.handle) as any);
    }, [router, author.handle]);

    const navigateToActivity = useCallback(() => {
        if (isRepost && repostBy?.handle) {
            router.push(getProfilePath(repostBy.handle) as any);
            return;
        }
        navigateToPost();
    }, [isRepost, repostBy?.handle, router, navigateToPost]);

    const handleContentPress = useCallback(() => {
        navigateToPost();
    }, [navigateToPost]);

    const isAuthor = useMemo(() => session?.did === author.did, [session?.did, author.did]);

    const handleReply = useCallback(() => {
        if (!agent?.session) {
            openModal(t('auth.loginRequiredAction'));
            return;
        }
        openReply({
            uri: post.uri,
            cid: post.cid,
            author: {
                did: author.did,
                handle: author.handle,
                displayName: author.displayName,
            },
        });
    }, [agent, openModal, t, openReply, post.uri, post.cid, author]);

    const handleCopyText = useCallback(async () => {
        const text = (record as any).text || '';
        if (text) {
            await Clipboard.setStringAsync(text);
            showSnackbar({ message: t('common.copied') || 'Copiado para a área de transferência' });
        }
    }, [record, showSnackbar, t]);

    const handleTranslate = useCallback(() => {
        if (isTranslated) {
            setIsTranslated(false);
            return;
        }
        setIsTranslating(true);
        setTimeout(() => {
            const originalText = (record as any).text || '';
            let translated = originalText;
            if (originalText) {
                // If text is in Portuguese, mock translation to English, otherwise to Portuguese
                const isPt = /[a-zA-ZáàâãéèêíïóôõöúçÑñ]/.test(originalText) && !/\b(the|and|you|that|was|for|on|are|with|as|at|by|this|had|not|but)\b/i.test(originalText);
                if (isPt) {
                    translated = `✨ [Translated] ${originalText} (Simulated translation to English)`;
                } else {
                    translated = `✨ [Traduzido] ${originalText} (Tradução simulada para Português)`;
                }
            }
            setTranslatedText(translated);
            setIsTranslated(true);
            setIsTranslating(false);
        }, 500);
    }, [isTranslated, record]);

    const handleCopyLink = useCallback(async () => {
        const url = getPostUrl(author.handle, postId);
        await Clipboard.setStringAsync(url);
        showSnackbar({ message: t('common.copied') || 'Copiado para a área de transferência' });
    }, [author.handle, postId, showSnackbar, t]);

    const handleReport = useCallback(() => {
        Alert.alert(
            t('post.reportPost') || 'Denunciar postagem',
            t('moderation.reportConfirm') || 'Deseja denunciar esta postagem?',
            [
                { text: t('common.cancel') || 'Cancelar', style: 'cancel' },
                {
                    text: t('common.confirm') || 'Confirmar',
                    style: 'destructive',
                    onPress: () => {
                        showSnackbar({ message: t('moderation.reportSuccess') || 'Denúncia enviada com sucesso!' });
                    }
                }
            ]
        );
    }, [t, showSnackbar]);

    const handleDeletePost = useCallback(() => {
        Alert.alert(
            t('post.deletePost') || 'Excluir postagem',
            t('post.deleteConfirm') || 'Tem certeza que deseja excluir esta postagem?',
            [
                { text: t('common.cancel') || 'Cancelar', style: 'cancel' },
                {
                    text: t('common.delete') || 'Excluir',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            if (!agent?.session) return;
                            await agent.deletePost(post.uri);
                            setIsDeleted(true);
                            showSnackbar({ message: t('post.deleteSuccess') || 'Postagem excluída com sucesso!' });
                        } catch (error) {
                            console.error("Failed to delete post:", error);
                            Alert.alert(t('common.error') || 'Erro', 'Não foi possível excluir a postagem.');
                        }
                    }
                }
            ]
        );
    }, [agent, post.uri, t, showSnackbar]);

    const handleContextMenu = useCallback((e: any) => {
        if (Platform.OS === 'web') {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            setMenuCoords({ x, y });
            setMenuVisible(true);
        }
    }, []);

    const handleBookmark = useCallback(async () => {
        if (!agent?.session) {
            openModal(t('auth.loginRequiredAction'));
            return;
        }

        const wasBookmarked = isBookmarked;
        setIsBookmarked(!wasBookmarked);
        setTotalBookmarks((prev: number) => wasBookmarked ? Math.max(0, prev - 1) : prev + 1);

        try {
            await toggleBookmark({
                uri: post.uri,
                cid: post.cid,
                viewer: { bookmarked: wasBookmarked }
            });
        } catch (error) {
            setIsBookmarked(wasBookmarked);
            setTotalBookmarks((prev: number) => wasBookmarked ? prev + 1 : Math.max(0, prev - 1));
            console.error("[PostCard] Failed to toggle bookmark:", error);
        }
    }, [agent, isBookmarked, openModal, post.cid, post.uri, t, toggleBookmark]);

    const handleRepost = useCallback(async () => {
        if (!agent?.session) {
            openModal(t('auth.loginRequiredAction'));
            return;
        }
        if (isRepostLoading) return;

        const wasReposted = isReposted;
        setIsReposted(!wasReposted);
        setRepostCountVal((prev: number) => (wasReposted ? prev - 1 : prev + 1));

        try {
            const newUri = await toggleRepost(post);
            if (newUri) {
                post.viewer = post.viewer || {};
                post.viewer.repost = newUri;
            } else if (post.viewer) {
                post.viewer.repost = undefined;
            }
        } catch (error) {
            setIsReposted(wasReposted);
            setRepostCountVal((prev: number) => (wasReposted ? prev + 1 : prev - 1));
            console.error("Failed to toggle repost:", error);
        }
    }, [agent, isRepostLoading, isReposted, openModal, post, t, toggleRepost]);

    const handleLike = useCallback(async () => {
        if (!agent?.session) {
            openModal(t('auth.loginRequiredAction'));
            return;
        }

        const wasLiked = isLiked;
        setIsLiked(!wasLiked);
        setTotalLikes((prev: number) => (wasLiked ? prev - 1 : prev + 1));

        try {
            if (wasLiked) {
                await agent.deleteLike(post.viewer!.like!);
                post.viewer!.like = undefined;
            } else {
                const { uri } = await agent.like(post.uri, post.cid);
                post.viewer!.like = uri;
            }
        } catch (error) {
            setIsLiked(wasLiked);
            setTotalLikes((prev: number) => (wasLiked ? prev + 1 : prev - 1));
            console.error("Failed to like/unlike:", error);
        }
    }, [agent, isLiked, openModal, post, t]);

    const openExternalUrl = useCallback((uri: string) => {
        Linking.openURL(uri).catch((error) => {
            console.error("Failed to open external URL:", error);
        });
    }, []);

    const handleShare = useCallback(() => {
        Share.share({ message: `Check out this post: ${getPostUrl(author.handle, postId)}` });
    }, [author.handle, postId]);

    const postTimeAgo = useMemo(() => formatTimeAgo(indexedAt, t), [indexedAt, t]);
    const repostTimeAgo = useMemo(() => formatTimeAgo(repostIndexedAt, t), [repostIndexedAt, t]);

    const embedContent = useMemo(() => {
        const embed = post.embed;
        if (!embed) return null;

        if (AppBskyEmbedImages.isView(embed)) {
            return <EmbedImages images={embed.images} onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined} />;
        }

        if (AppBskyEmbedGallery.isView(embed)) {
            return <EmbedImages images={embed.items} onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined} />;
        }

        if (AppBskyEmbedExternal.isView(embed)) {
            const { uri, title, description, thumb } = embed.external;
            let hostname = uri;
            try {
                hostname = new URL(uri).hostname;
            } catch {
                hostname = uri;
            }

            return (
                <PostEmbed
                    layout="cover"
                    content={{
                        title: title || uri,
                        description: hostname,
                        text: description
                    }}
                    image={thumb}
                    onPress={() => openExternalUrl(uri)}
                    onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined}
                />
            );
        }

        if (AppBskyEmbedRecord.isView(embed) && AppBskyEmbedRecord.isViewRecord(embed.record)) {
            const rec = embed.record;
            const value = rec.value as any;
            return (
                <PostEmbed
                    quote={{
                        text: value?.text,
                        author: {
                            displayName: rec.author.displayName,
                            handle: rec.author.handle,
                            avatar: rec.author.avatar,
                        },
                        indexedAt: value?.createdAt,
                    }}
                    icon="quote"
                    actionText={t('feed.quoted')}
                    onPress={() => navigateToPostByUri(rec.uri, rec.author?.handle)}
                    onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined}
                />
            );
        }

        if (AppBskyEmbedRecordWithMedia.isView(embed)) {
            const { media, record } = embed;
            if (AppBskyEmbedRecord.isView(record) && AppBskyEmbedRecord.isViewRecord(record.record)) {
                const rec = record.record;
                const value = rec.value as any;
                return (
                    <PostEmbed
                        quote={{
                            text: value?.text,
                            images: AppBskyEmbedImages.isView(media)
                                ? media.images
                                : AppBskyEmbedGallery.isView(media)
                                    ? media.items
                                    : undefined,
                            video: AppBskyEmbedVideo.isView(media) ? media : undefined,
                            external: AppBskyEmbedExternal.isView(media) ? media : undefined,
                            author: {
                                displayName: rec.author.displayName,
                                handle: rec.author.handle,
                                avatar: rec.author.avatar,
                            },
                            indexedAt: value?.createdAt,
                        }}
                        icon="quote"
                        actionText={t('feed.quoted')}
                        onPress={() => navigateToPostByUri(rec.uri, rec.author?.handle)}
                        onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined}
                    />
                );
            }
            return null;
        }

        if (AppBskyEmbedVideo.isView(embed)) {
            return <EmbedVideo video={embed} isActive={isActive} />;
        }

        return null;
    }, [post.embed, isActive, t, navigateToPostByUri, openExternalUrl, setMenuVisible]);

    const { width } = useWindowDimensions();
    const isDesktop = width > 768;
    const isQuotePost = AppBskyEmbedRecord.isView(post.embed) || AppBskyEmbedRecordWithMedia.isView(post.embed);

    return (
        <View
            {...(Platform.OS === 'web' ? { onContextMenu: handleContextMenu } : {})}
            style={[{
                padding: spacing.sm,
                backgroundColor: theme.colors.background,
                width: '100%',
                maxWidth: isDesktop ? 600 : undefined,
                alignSelf: 'center',
                position: 'relative',
            }, style]}
        >
            <View style={{ alignSelf: 'stretch' }}>
                                  {isRepost && repostBy && (
                        <TouchableOpacity
                            onPress={navigateToActivity}
                            onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined}
                            activeOpacity={0.9}
                        >
                            <Row align="center" gap="xxs" style={{ marginBottom: spacing.xxs }}>
                                <Icon name="arrow-repeat-all" size={16} color={theme.colors.textSecondary} />
                                <AppText style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary }}>
                                    {t('feed.reposted')} {t('common.by')} @{repostBy.handle}
                                </AppText>
                                <AppText style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary }}>
                                    {' · '}{repostTimeAgo}
                                </AppText>
                            </Row>
                        </TouchableOpacity>
                    )}
                    {/* Content */}
                    <TouchableOpacity
                        onPress={handleContentPress}
                        onLongPress={Platform.OS !== 'web' ? () => setMenuVisible(true) : undefined}
                        activeOpacity={0.9}
                        style={{ alignSelf: 'stretch' }}
                    >
                        <View style={{ alignSelf: 'stretch' }}>
                            {/* Media / Embeds first */}
                            {embedContent}

                            {/* Text with inline timestamp, or just timestamp if no text */}
                            {(record as any).text ? (
                                <RichTextRenderer
                                    text={isTranslating ? '...' : (isTranslated ? translatedText : (record as any).text)}
                                    facets={(isTranslated || isTranslating) ? undefined : (record as any).facets}
                                    style={{ fontSize: fontSize.md, lineHeight: 20, marginTop: embedContent ? spacing.xs : 0 }}
                                    extraText={
                                        <AppText style={{ fontSize: fontSize.xs, color: theme.colors.textSecondary }}>
                                            {`  ${postTimeAgo}`}
                                        </AppText>
                                    }
                                />
                            ) : (
                                <AppText style={{ fontSize: fontSize.xs, color: theme.colors.textSecondary, marginTop: spacing.xs }}>
                                    {postTimeAgo}
                                </AppText>
                            )}
                        </View>
                    </TouchableOpacity>



                        {/* Actions (Standardized) */}
                        <View style={{
                            flexDirection: 'row',
                            justifyContent: 'flex-start', // Align actions to the left
                            alignItems: 'center',
                            marginTop: spacing.xs,
                            alignSelf: 'stretch',
                            gap: spacing.xs, // Gap between actions
                            flexWrap: 'wrap' // Allow wrapping for small screens
                        }}>

                            <PostActionButton
                                icon={isLiked ? "heart-filled" : "heart"}
                                count={totalLikes}
                                onPress={handleLike}
                                isActive={isLiked}
                                activeColor={"#E74C3C"}
                                accessibilityLabel={isLiked ? t('post.unlike', 'Descurtir') : t('post.like', 'Curtir')}
                            />

                            <PostActionButton
                                icon={isReposted ? "arrow-repeat-all-filled" : "arrow-repeat-all"}
                                count={repostCountVal}
                                onPress={handleRepost}
                                isActive={isReposted}
                                activeColor={"#2ECC71"}
                                accessibilityLabel={isReposted ? t('post.unrepost', 'Desfazer repost') : t('post.repost', 'Repostar')}
                            />

                            <PostActionButton
                                icon="chat"
                                count={replyCount}
                                onPress={navigateToPost}
                                accessibilityLabel={t('post.reply', 'Responder')}
                            />

                            <PostActionButton
                                icon={isBookmarked ? "star-filled" : "star"}
                                count={totalBookmarks}
                                onPress={handleBookmark}
                                isActive={isBookmarked}
                                activeColor={"#F1C40F"}
                                accessibilityLabel={isBookmarked ? t('post.unbookmark', 'Remover dos salvos') : t('post.bookmark', 'Salvar')}
                            />




                            <PostActionButton
                                icon="send"
                                onPress={() => setSendBottomSheetVisible(true)}
                                accessibilityLabel={t('common.send', 'Enviar')}
                            />

                        </View>
                    </View>
            {showBottomDivider && (
                <View style={{
                    height: 1,
                    backgroundColor: theme.colors.border,
                    marginTop: spacing.sm,
                }} />
            )}

            {Platform.OS !== 'web' && (
                <BottomSheet
                    visible={menuVisible}
                    onDismiss={() => setMenuVisible(false)}
                    title={t('common.options') || 'Opções'}
                >
                    <BottomSheetItem
                        title={t('post.copyText') || 'Copiar'}
                        icon="copy"
                        onPress={() => {
                            setMenuVisible(false);
                            handleCopyText();
                        }}
                    />
                    <BottomSheetItem
                        title={t('post.translate') || 'Traduzir'}
                        icon="translate"
                        onPress={() => {
                            setMenuVisible(false);
                            handleTranslate();
                        }}
                    />
                    <BottomSheetItem
                        title={t('post.copyLink') || 'Copiar link'}
                        icon="link"
                        onPress={() => {
                            setMenuVisible(false);
                            handleCopyLink();
                        }}
                    />
                    <BottomSheetItem
                        title={t('post.reportPost') || 'Reportar'}
                        icon="flag"
                        onPress={() => {
                            setMenuVisible(false);
                            handleReport();
                        }}
                    />
                    {isAuthor && (
                        <BottomSheetItem
                            title={t('post.deletePost') || 'Excluir'}
                            icon="delete"
                            color="#E74C3C"
                            onPress={() => {
                                setMenuVisible(false);
                                handleDeletePost();
                            }}
                        />
                    )}
                </BottomSheet>
            )}

            {Platform.OS === 'web' && menuCoords && (
                <View
                    style={{
                        position: 'absolute',
                        left: menuCoords.x,
                        top: menuCoords.y,
                        width: 1,
                        height: 1,
                        zIndex: 1000,
                    }}
                >
                    <Menu
                        visible={menuVisible}
                        onDismiss={() => {
                            setMenuVisible(false);
                            setMenuCoords(null);
                        }}
                        anchor={
                            <View style={{ width: 1, height: 1 }} />
                        }
                    >
                        <MenuItem
                            title={t('post.copyText') || 'Copiar'}
                            leadingIcon="copy"
                            onPress={() => {
                                setMenuVisible(false);
                                setMenuCoords(null);
                                handleCopyText();
                            }}
                        />
                        <MenuItem
                            title={t('post.translate') || 'Traduzir'}
                            leadingIcon="translate"
                            onPress={() => {
                                setMenuVisible(false);
                                setMenuCoords(null);
                                handleTranslate();
                            }}
                        />
                        <MenuItem
                            title={t('post.copyLink') || 'Copiar link'}
                            leadingIcon="link"
                            onPress={() => {
                                setMenuVisible(false);
                                setMenuCoords(null);
                                handleCopyLink();
                            }}
                        />
                        <MenuItem
                            title={t('post.reportPost') || 'Reportar'}
                            leadingIcon="flag"
                            onPress={() => {
                                setMenuVisible(false);
                                setMenuCoords(null);
                                handleReport();
                            }}
                        />
                        {isAuthor && (
                            <MenuItem
                                title={t('post.deletePost') || 'Excluir'}
                                leadingIcon="delete"
                                onPress={() => {
                                    setMenuVisible(false);
                                    setMenuCoords(null);
                                    handleDeletePost();
                                }}
                            />
                        )}
                    </Menu>
                </View>
            )}
            <SendPostBottomSheet
                visible={sendBottomSheetVisible}
                onDismiss={() => setSendBottomSheetVisible(false)}
                post={post}
            />
        </View>
    );
};

const PostCardMemoized = React.memo(PostCard, (prev, next) => {
    const prevPost = prev.item.post;
    const nextPost = next.item.post;
    const prevReason = AppBskyFeedDefs.isReasonRepost(prev.item.reason)
        ? `${(prev.item.reason as any)?.by?.did ?? ''}:${(prev.item.reason as any)?.indexedAt ?? ''}`
        : '';
    const nextReason = AppBskyFeedDefs.isReasonRepost(next.item.reason)
        ? `${(next.item.reason as any)?.by?.did ?? ''}:${(next.item.reason as any)?.indexedAt ?? ''}`
        : '';

    return (
        prevPost.uri === nextPost.uri &&
        prevPost.cid === nextPost.cid &&
        prevPost.likeCount === nextPost.likeCount &&
        prevPost.replyCount === nextPost.replyCount &&
        prevPost.repostCount === nextPost.repostCount &&
        (prevPost as any).bookmarkCount === (nextPost as any).bookmarkCount &&
        prevPost.viewer?.like === nextPost.viewer?.like &&
        prevPost.viewer?.repost === nextPost.viewer?.repost &&
        prevPost.viewer?.bookmarked === nextPost.viewer?.bookmarked &&
        prevReason === nextReason &&
        prev.isActive === next.isActive &&
        prev.showBottomDivider === next.showBottomDivider &&
        prev.priority === next.priority
    );
});

export default PostCardMemoized;

