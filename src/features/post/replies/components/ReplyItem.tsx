import React, { useMemo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { formatRelativeTime } from '@/core/utils/format';
import { formatNumber } from '@/core/utils';
import { useSession } from '@/core/state/session';
import { Stack, Row, AppText, Avatar } from '@/design/components';
import { Icon } from '@/design/components/icons/Icon';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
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
        <Row align="flex-start" style={[styles.container, { paddingLeft: depth > 0 ? 0 : spacing.xs }]}>
            {/* Avatar - Top Aligned */}
            <TouchableOpacity onPress={onProfilePress} accessibilityRole="button">
                <Avatar
                    uri={author.avatar}
                    size={15}
                    style={{ marginTop: 3 }}
                    label={author.displayName?.charAt(0) || author.handle.charAt(0)}
                />
            </TouchableOpacity>

            {/* Content & Like Wrapper - Stretches height to match longest column */}
            <Row style={{ flex: 1, alignItems: 'stretch' }}>
                {/* Content Column */}
                <Stack flex={1} style={styles.content}>
                    {/* Header: Name */}
                    <Row align="center" gap="xxs" style={styles.headerRow}>
                        <AppText
                            variant="caption"
                            color={isCreator ? theme.colors.primary : theme.colors.textSecondary}
                            style={[styles.authorName, { flexShrink: 1 }]}
                            numberOfLines={1}
                        >
                            {author.displayName || author.handle}
                        </AppText>
                    </Row>

                    {/* Reply Text */}
                    <ContentOverlay decision={moderation}>
                        <AppText variant="body" style={styles.replyText}>
                            {replyToAuthor && depth > 0 && (
                                <AppText color={theme.colors.primary}>@{replyToAuthor} </AppText>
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

                    {/* Footer Actions: Time, Reply */}
                    <Row align="center" gap="sm" style={styles.footerRow}>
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
                                color={theme.colors.textPrimary}
                                style={[styles.footerText, { fontWeight: '500' }]}
                            >
                                {t('post.reply')}
                            </AppText>
                        </TouchableOpacity>

                        <TouchableOpacity style={{ padding: 2 }} accessibilityLabel={t('common.more', 'More')} accessibilityRole="button">
                            <Icon name="more" size={16} color={theme.colors.textSecondary} />
                        </TouchableOpacity>
                    </Row>
                </Stack>

                {/* Right Column: Like Button */}
                <Stack style={styles.likeContainer}>
                    <TouchableOpacity
                        onPress={handleLike}
                        accessibilityRole="button"
                        accessibilityLabel={liked ? t('post.unlike', 'Unlike') : t('post.like', 'Like')}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        style={{ alignItems: 'center' }}
                    >
                        <View style={[styles.likeCircle, { borderColor: theme.colors.border }]}>
                            <Icon
                                name={liked ? "heart-filled" : "heart"}
                                size={18} // Slightly smaller icon specifically for this circle
                                color={liked ? theme.colors.primary : theme.colors.textPrimary}
                            />
                        </View>
                        <AppText
                            variant="caption"
                            color={liked ? theme.colors.primary : theme.colors.textPrimary}
                            style={{ fontSize: fontSize.xxs, marginTop: 4 }}
                        >
                            {likeCount > 0 ? formatNumber(likeCount) : ""}
                        </AppText>
                    </TouchableOpacity>
                </Stack>
            </Row>
        </Row>
    );
}, (prev, next) => {
    const prevData = 'post' in prev.reply ? prev.reply.post : prev.reply;
    const nextData = 'post' in next.reply ? next.reply.post : next.reply;

    return (
        prevData?.uri === nextData?.uri &&
        prevData?.cid === nextData?.cid &&
        prevData?.indexedAt === nextData?.indexedAt &&
        prevData?.likeCount === nextData?.likeCount &&
        prevData?.viewer?.like === nextData?.viewer?.like &&
        prev.postAuthorDid === next.postAuthorDid &&
        prev.depth === next.depth &&
        prev.replyToAuthor === next.replyToAuthor &&
        prev.isExpanded === next.isExpanded &&
        prev.childCount === next.childCount &&
        prev.isLoadingChildren === next.isLoadingChildren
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
    },
    authorName: {
        fontSize: fontSize.xsPlus,
        fontWeight: '600',
        lineHeight: 20,
    },
    replyText: {
        fontSize: fontSize.md,
        lineHeight: 20,
    },
    mediaContainer: {
        marginBottom: spacing.xs,
        marginTop: spacing.xxs,
    },
    footerRow: {
        marginTop: 4,
    },
    footerText: {
        fontSize: fontSize.xsPlus,
        lineHeight: 20,
    },
    likeContainer: {
        alignItems: 'center',
        justifyContent: 'center', // Push to bottom
        paddingLeft: spacing.xs,
        minWidth: 40,

    },
    likeCircle: {
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
});
