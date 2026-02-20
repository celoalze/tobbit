import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { View, TouchableOpacity, ViewStyle, Linking, useWindowDimensions, Share } from 'react-native';
import { useTheme } from '@/design/theme';
import { Image } from 'expo-image';
import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedRecord, AppBskyEmbedRecordWithMedia, AppBskyEmbedVideo, AppBskyEmbedExternal } from '@atproto/api';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

// New Import
import { PostEmbed } from './PostEmbed';

import UniversalVideoPlayer from '@/core/utils/VideoPlayer';
import { RichTextRenderer } from '@/core/utils/RichTextRenderer';

import { Avatar } from '@/design/components/icons';
import { formatNumber } from '@/core/utils/format';
import { useSession } from '@/core/state/session';
import { useBookmarks } from '@/core/hooks/useBookmarks';
import { useRepost } from '@/core/hooks/useRepost';
import { useAuthModal } from '@/core/state/auth-modal';
import { AppText, Row } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { extractPostId, getPostPath, getPostUrl, getProfilePath } from '@/core/config';
import { useLightbox } from '@/features/lightbox';


// --- Sub-components for Embeds (Consolidated) ---

// 1. EmbedImages
const EmbedImages = React.memo(({ images, fullHeight, priority = 'normal' }: { images: AppBskyEmbedImages.ViewImage[], fullHeight?: boolean, priority?: 'high' | 'normal' | 'low' }) => {
    const count = images.length;
    const { openLightbox } = useLightbox();

    if (count === 0) return null;

    const handlePress = useCallback((index: number) => {
        openLightbox(
            images.map(img => ({
                type: 'image',
                uri: img.fullsize,
                aspectRatio: img.aspectRatio ? img.aspectRatio.width / img.aspectRatio.height : undefined
            })),
            index
        );
    }, [images, openLightbox]);

    const renderImage = (uri: string, style: any, index: number) => (
        <TouchableOpacity
            activeOpacity={0.9}
            style={[style, { overflow: 'hidden' }]}
            onPress={() => handlePress(index)}
        >
            <Image
                source={{ uri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
                priority={priority}
                recyclingKey={uri}
            />
        </TouchableOpacity>
    );

    const getDisplayUri = (img: AppBskyEmbedImages.ViewImage) => img.thumb || img.fullsize;

    // Single Image
    if (count === 1) {
        const aspectRatio = images[0].aspectRatio?.width && images[0].aspectRatio?.height
            ? images[0].aspectRatio.width / images[0].aspectRatio.height
            : 16 / 9;
        // Allow taller images (min 0.4 = 2.5:1 portrait) and wider images (max 2.5 = landscape)
        const finalRatio = Math.max(0.4, Math.min(aspectRatio, 2.5));

        return (
            <View style={{ width: '100%', aspectRatio: fullHeight ? undefined : finalRatio, height: fullHeight ? 300 : undefined, borderRadius: radius.lg, overflow: 'hidden', marginTop: spacing.xs }}>
                {renderImage(getDisplayUri(images[0]), { width: '100%', height: '100%' }, 0)}
            </View>
        );
    }

    // Grid Layouts
    if (count === 2) {
        return (
            <View style={{ flexDirection: 'row', width: '100%', aspectRatio: 2, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xxs, marginTop: spacing.xs }}>
                {images.map((img, i) => (
                    <View key={i} style={{ flex: 1 }}>
                        {renderImage(getDisplayUri(img), { width: '100%', height: '100%', borderRadius: radius.lg }, i)}
                    </View>
                ))}
            </View>
        );
    }

    if (count === 3) {
        return (
            <View style={{ flexDirection: 'row', width: '100%', aspectRatio: 2, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xxs, marginTop: spacing.xs }}>
                <View style={{ flex: 1 }}>
                    {renderImage(getDisplayUri(images[0]), { width: '100%', height: '100%', borderRadius: radius.lg }, 0)}
                </View>
                <View style={{ flex: 1, gap: spacing.xxs }}>
                    <View style={{ flex: 1 }}>
                        {renderImage(getDisplayUri(images[1]), { width: '100%', height: '100%', borderRadius: radius.lg }, 1)}
                    </View>
                    <View style={{ flex: 1 }}>
                        {renderImage(getDisplayUri(images[2]), { width: '100%', height: '100%', borderRadius: radius.lg }, 2)}
                    </View>
                </View>
            </View>
        );
    }

    // 4 or more
    return (
        <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', gap: spacing.xxs, marginTop: spacing.xs }}>
            <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                <View style={{ flex: 1 }}>{renderImage(getDisplayUri(images[0]), { width: '100%', height: '100%', borderRadius: radius.lg }, 0)}</View>
                <View style={{ flex: 1 }}>{renderImage(getDisplayUri(images[1]), { width: '100%', height: '100%', borderRadius: radius.lg }, 1)}</View>
            </View>
            <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xxs }}>
                <View style={{ flex: 1 }}>{renderImage(getDisplayUri(images[2]), { width: '100%', height: '100%', borderRadius: radius.md }, 2)}</View>
                <View style={{ flex: 1 }}>{renderImage(getDisplayUri(images[3]), { width: '100%', height: '100%', borderRadius: radius.md }, 3)}</View>
            </View>
        </View>
    );
});

const formatTimeAgo = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = Date.now();
    const diff = (now - date.getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return date.toLocaleDateString();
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
            marginTop: spacing.xs,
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
}

const PostActionButton = React.memo(({
    icon,
    count,
    onPress,
    isActive = false,
    activeColor,
    defaultColor,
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
                padding: spacing.sm, // standard padding for all buttons
            }}
        >
            <Icon
                name={icon}
                size={24}
                color={color}
            />
            {count !== undefined && count > 0 && (
                <AppText variant="caption" style={{ color: color }}>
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
    const { agent } = useSession();
    const theme = useTheme();
    const { openModal } = useAuthModal();
    const router = useRouter();

    const { post, reason } = item || {};
    if (!post) return null;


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
            router.push(getPostPath(handle, targetPostId) as any);
            return;
        }
        router.push(`/post/${encodeURIComponent(uri)}` as any);
    }, [router]);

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

    const postTimeAgo = useMemo(() => formatTimeAgo(indexedAt), [indexedAt]);
    const repostTimeAgo = useMemo(() => formatTimeAgo(repostIndexedAt), [repostIndexedAt]);

    const embedContent = useMemo(() => {
        const embed = post.embed;
        if (!embed) return null;

        if (AppBskyEmbedImages.isView(embed)) {
            return <EmbedImages images={embed.images} />;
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
                    actionText={t('feed.quoted', 'Quoted')}
                    onPress={() => navigateToPostByUri(rec.uri, rec.author?.handle)}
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
                            images: AppBskyEmbedImages.isView(media) ? media.images : undefined,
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
                        actionText={t('feed.quoted', 'Quoted')}
                        onPress={() => navigateToPostByUri(rec.uri, rec.author?.handle)}
                    />
                );
            }
            return null;
        }

        if (AppBskyEmbedVideo.isView(embed)) {
            return <EmbedVideo video={embed} isActive={isActive} />;
        }

        return null;
    }, [post.embed, isActive, t, navigateToPostByUri, openExternalUrl]);

    const { width } = useWindowDimensions();
    const isDesktop = width > 768;
    const isQuotePost = AppBskyEmbedRecord.isView(post.embed) || AppBskyEmbedRecordWithMedia.isView(post.embed);

    return (
        <View style={[{
            padding: spacing.sm,
            backgroundColor: theme.colors.background,
            width: '100%',
            maxWidth: isDesktop ? 600 : undefined,
            alignSelf: 'center',
        }, style]}>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                {/* Content Column */}
                <View style={{ flex: 1 }}>

                    {isRepost && repostBy && (
                        <TouchableOpacity onPress={navigateToActivity} activeOpacity={0.9}>
                            <Row align="center" gap="xxs" style={{ marginBottom: spacing.xxs }}>
                                <Icon name="arrow-repeat-all" size={16} color={theme.colors.textSecondary} />
                                <AppText style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary }}>
                                    {t('feed.reposted', 'Reshared')} {t('common.by', 'by')} @{repostBy.handle}
                                </AppText>
                                <AppText style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary }}>
                                    {' · '}{repostTimeAgo}
                                </AppText>
                            </Row>
                        </TouchableOpacity>
                    )}

                    {/* Header: Name & Time & Action */}
                    <View style={{ marginBottom: 0 }}>
                        <Row align="center" gap="xxs">
                            <TouchableOpacity onPress={navigateToProfile}>
                                <Avatar uri={avatarUri} size={16} />
                            </TouchableOpacity>

                            <AppText
                                style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary, flex: 1 }}
                                numberOfLines={1}
                            >
                                <AppText onPress={navigateToProfile} style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary, fontWeight: '400' }}>
                                    {displayName}
                                </AppText>
                                <AppText style={{ fontSize: fontSize.smPlus, color: theme.colors.textSecondary, marginLeft: spacing.xxs }}>
                                    {'· '}{postTimeAgo}
                                </AppText>
                            </AppText>

                            <TouchableOpacity onPress={() => { }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Icon name="more-horizontal" size={24} color={theme.colors.textPrimary} />
                            </TouchableOpacity>
                        </Row>
                    </View>
                    {/* Post Content Container */}
                    <View style={{
                        overflow: 'hidden',
                    }}>
                        {/* NEW: Context Lines (Replies & Quotes & Reposts) */}


                        {/* Content */}
                        <TouchableOpacity onPress={handleContentPress} activeOpacity={0.9}>
                            <View style={{ paddingTop: spacing.xxs }}>
                                {isQuotePost ? (
                                    <>
                                        {/* Media/Quote Embeds first */}
                                        {embedContent}
                                        {/* Text */}
                                        {(record as any).text && (
                                            <RichTextRenderer
                                                text={(record as any).text}
                                                facets={(record as any).facets}
                                                style={{ fontSize: fontSize.md, lineHeight: 20 }}
                                            />
                                        )}
                                    </>
                                ) : (
                                    <>
                                    {/* Text */}
                                        {(record as any).text && (
                                            <RichTextRenderer
                                                text={(record as any).text}
                                                facets={(record as any).facets}
                                                style={{ fontSize: fontSize.md, lineHeight: 20 }}
                                            />
                                        )} 
                                        {/* Media Embeds */}
                                        {embedContent}
                                          
                                    </>
                                )}
                            </View>
                        </TouchableOpacity>



                        {/* Actions (Standardized) */}
                        <View style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between', // Use flex-start to align actions to the left
                            alignItems: 'center',
                            marginTop: spacing.xs,
                            width: '100%',

                            flexWrap: 'wrap' // Allow wrapping for small screens
                        }}>

                            <PostActionButton
                                icon={isLiked ? "heart-filled" : "heart"}
                                count={totalLikes}
                                onPress={handleLike}
                                isActive={isLiked}
                                activeColor={"#E74C3C"}
                            />

                            <PostActionButton
                                icon={isReposted ? "arrow-repeat-all-filled" : "arrow-repeat-all"}
                                count={repostCountVal}
                                onPress={handleRepost}
                                isActive={isReposted}
                                activeColor={"#2ECC71"}
                            />

                            <PostActionButton
                                icon="chat"
                                count={replyCount}
                                onPress={navigateToPost}
                            />

                            <PostActionButton
                                icon={isBookmarked ? "star-filled" : "star"}
                                count={totalBookmarks}
                                onPress={handleBookmark}
                                isActive={isBookmarked}
                                activeColor={"#F1C40F"}
                            />




                            <PostActionButton
                                icon="share-ios"
                                onPress={handleShare}
                            />

                        </View>
                    </View>
                </View>
            </View>
            {showBottomDivider && (
                <View style={{
                    height: 1,
                    backgroundColor: theme.colors.border,
                    marginTop: spacing.sm,
                }} />
            )}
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

