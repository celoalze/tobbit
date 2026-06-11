import React, { useMemo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View, StyleSheet, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { formatRelativeTime } from '@/core/utils/format';
import { formatNumber } from '@/core/utils';
import { useSession } from '@/core/state/session';
import { Stack, Row, AppText, Avatar } from '@/design/components';
import { Icon } from '@/design/components/icons/Icon';
import { spacing } from '@/design/tokens/spacing';
import { useModeration } from '@/core/hooks/useModeration';
import { moderatePost } from '@atproto/api';
import { ContentOverlay } from '@/design/components/moderation/ContentOverlay';
import { ReplyMedia } from './ReplyMedia';
import { useLightbox, LightboxMediaItem } from '@/features/lightbox';


/**
 * ReplyItem - Individual reply component
 * Supports hierarchical threading with depth indication, media previews, and expansion controls
 */

interface ReplyItemProps {
    reply: any;
    postAuthorDid?: string;
    depth?: number;                  // Nível de profundidade (0 = root)
    replyToAuthor?: string;         // Handle do autor sendo respondido
    onPress?: () => void;
    onLikePress?: () => void;
    onReplyPress?: () => void;
    onProfilePress?: () => void;
    onExpandReplies?: () => void;   // Callback para expandir sub-replies
    isExpanded?: boolean;           // Se as sub-replies estão expandidas
    childCount?: number;            // Contagem de respostas filhas
    isLoadingChildren?: boolean;    // Se está carregando filhos
}

export const ReplyItem = React.memo(function ReplyItem({
    reply,
    postAuthorDid,
    depth = 0,
    replyToAuthor,
    onPress,
    onLikePress,
    onReplyPress,
    onProfilePress,
    onExpandReplies,
    isExpanded = false,
    childCount = 0,
    isLoadingChildren = false,
}: ReplyItemProps) {
    const theme = useTheme();
    const { t } = useTranslation();
    const { agent } = useSession();
    const replyData = 'post' in reply ? reply.post : reply;
    const author = replyData.author;
    const record = replyData.record as any;

    const [liked, setLiked] = useState<boolean>(!!replyData.viewer?.like);
    const [likeCount, setLikeCount] = useState<number>(replyData.likeCount || 0);
    const [isHovered, setIsHovered] = useState(false);
    const isWeb = Platform.OS === 'web';

    const moderationOpts = useModeration();
    const moderation = useMemo(() => {
        return (replyData && moderationOpts) ? moderatePost(replyData, moderationOpts) : undefined;
    }, [replyData, moderationOpts]);

    // Check if author is the original post creator
    const isCreator = postAuthorDid && author.did === postAuthorDid;

    // Extract media from embed using type-safe approach
    const media = useMemo(() => {
        const embed = replyData.embed as any;
        if (!embed) return null;

        // Check for direct images embed
        if (embed.$type === 'app.bsky.embed.images#view' && embed.images) {
            return { type: 'images' as const, images: embed.images };
        }
        // Check for direct gallery embed
        if (embed.$type === 'app.bsky.embed.gallery#view' && embed.items) {
            const mappedImages = embed.items.map((item: any) => ({
                ...item,
                thumb: item.thumbnail || item.thumb
            }));
            return { type: 'images' as const, images: mappedImages };
        }
        // Check for direct video embed
        if (embed.$type === 'app.bsky.embed.video#view') {
            return { type: 'video' as const, video: embed };
        }
        // Check for record with media embed
        if (embed.$type === 'app.bsky.embed.recordWithMedia#view' && embed.media) {
            const mediaEmbed = embed.media;
            if (mediaEmbed.$type === 'app.bsky.embed.images#view' && mediaEmbed.images) {
                return { type: 'images' as const, images: mediaEmbed.images };
            }
            if (mediaEmbed.$type === 'app.bsky.embed.gallery#view' && mediaEmbed.items) {
                const mappedImages = mediaEmbed.items.map((item: any) => ({
                    ...item,
                    thumb: item.thumbnail || item.thumb
                }));
                return { type: 'images' as const, images: mappedImages };
            }
            if (mediaEmbed.$type === 'app.bsky.embed.video#view') {
                return { type: 'video' as const, video: mediaEmbed };
            }
        }
        return null;
    }, [replyData.embed]);



    /**
     * Handle like action with optimistic UI
     */
    const handleLike = useCallback(async () => {
        const nextLiked = !liked;
        setLiked(nextLiked);
        setLikeCount(prev => (nextLiked ? prev + 1 : Math.max(prev - 1, 0)));

        if (onLikePress) {
            onLikePress();
            return;
        }

        if (!agent) return;
        try {
            if (nextLiked) {
                const { uri } = await agent.like(replyData.uri, replyData.cid);
                replyData.viewer = { ...(replyData.viewer || {}), like: uri };
            } else {
                if (replyData.viewer?.like) await agent.deleteLike(replyData.viewer.like);
                if (replyData.viewer) replyData.viewer.like = undefined as any;
            }
        } catch (err) {
            setLiked(!nextLiked);
            setLikeCount(prev => (nextLiked ? Math.max(prev - 1, 0) : prev + 1));
            console.warn("Failed to toggle reply like", err);
        }
    }, [liked, agent, replyData, onLikePress]);

    /**
     * Handle media press - open in lightbox
     */
    const { openLightbox } = useLightbox();

    /**
     * Handle media press - open in lightbox
     */
    const handleMediaPress = useCallback(() => {
        if (!media) return;

        if (media.type === 'images') {
            const items: LightboxMediaItem[] = media.images.map((img: any) => ({
                type: 'image',
                uri: img.fullsize,
                original: img
            }));
            openLightbox(items, 0);
        } else if (media.type === 'video') {
            openLightbox([{
                type: 'video',
                uri: media.video.playlist,
                poster: media.video.thumbnail,
                original: media.video
            }]);
        }
    }, [media, openLightbox]);

    return (
        <View
            style={[styles.container, { paddingLeft: depth > 0 ? 0 : spacing.xs, flexDirection: 'row', alignItems: 'flex-start' }]}
            {...({
                onMouseEnter: () => {
                    if (isWeb) setIsHovered(true);
                },
                onMouseLeave: () => {
                    if (isWeb) setIsHovered(false);
                }
            } as any)}
        >
            {/* Avatar - Top Aligned */}
            <TouchableOpacity onPress={onProfilePress} accessibilityRole="button">
                <Avatar
                    uri={author.avatar}
                    size={32}
                    style={{ marginTop: spacing.xxs }}
                    label={author.displayName?.charAt(0) || author.handle.charAt(0)}
                />
            </TouchableOpacity>

            {/* Content Wrapper */}
            <Row style={{ flex: 1, alignItems: 'stretch' }}>
                <Stack flex={1} style={styles.content}>
                    {/* Header: Name */}
                    <Row align="center" gap="xxs" style={styles.headerRow}>
                        <View style={styles.headerLeft}>
                            <AppText
                                variant="subtitle"
                                color={theme.colors.textPrimary}
                                style={[styles.authorName, { flexShrink: 1 }]}
                                numberOfLines={1}
                            >
                                {author.displayName || author.handle}
                            </AppText>
                            {isCreator && (
                                <AppText
                                    variant="caption"
                                    color={theme.colors.primary}
                                    style={styles.creatorBadge}
                                    numberOfLines={1}
                                >
                                    {t('post.creator')}
                                </AppText>
                            )}
                        </View>
                        {isWeb && isHovered && (
                            <TouchableOpacity
                                style={styles.moreButton}
                                accessibilityLabel={t('common.more')}
                                accessibilityRole="button"
                            >
                                <Icon name="more-horizontal" size={20} color={theme.colors.textPrimary} />
                            </TouchableOpacity>
                        )}
                    </Row>

                    {/* Reply Text */}
                    <ContentOverlay decision={moderation}>
                        <AppText variant="body" style={styles.replyText}>
                            {replyToAuthor && depth > 0 && (
                                <AppText variant="body" color={theme.colors.primary}>@{replyToAuthor} </AppText>
                            )}
                            {record?.text}
                        </AppText>
                    </ContentOverlay>

                    {/* Media */}
                    {media && (
                        <View style={styles.mediaContainer}>
                            <ContentOverlay decision={moderation}>
                                <ReplyMedia
                                    images={media.type === 'images' ? media.images : undefined}
                                    video={media.type === 'video' ? media.video : undefined}
                                    onPress={handleMediaPress}
                                />
                            </ContentOverlay>
                        </View>
                    )}

                    {/* Footer Actions: Time, Reply (Left) + Like (Right) */}
                    <Row align="center" style={styles.footerRow}>
                        <Row align="center" gap="sm" style={styles.footerLeft}>
                            <AppText
                                variant="caption"
                                color={theme.colors.textSecondary}
                                style={styles.footerText}
                            >
                                {formatRelativeTime(replyData.indexedAt)}
                            </AppText>

                            <TouchableOpacity
                                onPress={onReplyPress}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <AppText
                                    variant="caption"
                                    color={theme.colors.textSecondary}
                                    style={[styles.footerText, { fontWeight: '400' }]}
                                >
                                    {t('post.reply')}
                                </AppText>
                            </TouchableOpacity>

                        </Row>

                        <TouchableOpacity
                            onPress={handleLike}
                            accessibilityRole="button"
                            accessibilityLabel={liked ? t('post.unlike') : t('post.like')}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            style={styles.footerLike}
                        >
                            <Icon
                                name={liked ? "heart-filled" : "heart"}
                                size={18}
                                color={liked ? theme.colors.primary : theme.colors.textSecondary}
                            />
                            {likeCount > 0 && (
                                <AppText
                                    variant="caption"
                                    color={liked ? theme.colors.primary : theme.colors.textSecondary}
                                    style={styles.footerLikeText}
                                >
                                    {formatNumber(likeCount)}
                                </AppText>
                            )}
                        </TouchableOpacity>
                    </Row>
                </Stack>
            </Row>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        paddingVertical: spacing.xs + 4,
        paddingRight: spacing.xs,
    },
    content: {
        marginLeft: spacing.xs,
    },
    headerRow: {
        marginBottom: 0,
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        paddingRight: spacing.xs,
    },
    authorName: {
        fontWeight: '600',
    },
    creatorBadge: {
        fontWeight: '600',
    },
    moreButton: {
        padding: 0,
    },
    replyText: {
    },
    mediaContainer: {
        marginBottom: spacing.xs,
        marginTop: spacing.xxs,
    },
    footerRow: {
        marginTop: 4,
        justifyContent: 'space-between',
    },
    footerLeft: {
        flex: 1,
    },
    footerText: {
    },
    footerLike: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: spacing.sm,
    },
    footerLikeText: {
        marginLeft: 4,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
});
