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

    // Moderation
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
        <Row align="flex-start" style={[styles.container, { paddingLeft: depth > 0 ? 0 : spacing.sm }]}>
            {/* Avatar - Top Aligned */}
            <TouchableOpacity onPress={onProfilePress} accessibilityRole="button">
                <Avatar
                    uri={author.avatar}
                    size={30}
                    style={{ marginTop: spacing.xxs }}
                    label={author.displayName?.charAt(0) || author.handle.charAt(0)}
                />
            </TouchableOpacity>

            {/* Content Column */}
            <Stack flex={1} style={styles.content}>
                {/* Header: Name, Time, More */}
                <Row align="center" justify="space-between" style={styles.headerRow}>
                    <Row align="center" gap="xxs" style={{ flex: 1 }}>
                        <AppText
                            variant="caption"
                            color={isCreator ? theme.colors.primary : theme.colors.textSecondary}
                            style={[styles.authorName, { flexShrink: 1 }]}
                            numberOfLines={1}
                        >
                            {author.displayName || author.handle}
                        </AppText>

                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                            style={{ flexShrink: 0 }}
                            numberOfLines={1}
                        >
                            • {formatRelativeTime(replyData.indexedAt)}
                        </AppText>


                    </Row>

                    {/* More Options Icon */}
                    <TouchableOpacity style={{ padding: 4 }}>
                        <Icon name="more" size={16} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                </Row>

                {/* Reply Text */}
                <ContentOverlay moderation={moderation?.ui('contentView')}>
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
                        <ReplyMedia
                            images={media.type === 'images' ? media.images : undefined}
                            video={media.type === 'video' ? media.video : undefined}
                            onPress={handleMediaPress}
                        />
                    </View>
                )}

                {/* Footer Actions: Like, Reply */}
                <Row align="center" gap="xs" style={styles.footerRow}>
                    {/* Like Action */}
                    <TouchableOpacity
                        onPress={handleLike}
                        style={styles.actionButton}
                        accessibilityRole="button"
                        accessibilityLabel={liked ? "Unlike" : "Like"}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Icon
                            name={liked ? "heart-filled" : "heart"}
                            size={16}
                            color={liked ? theme.colors.primary : theme.colors.textPrimary}
                        />
                        <AppText
                            variant="caption"
                            color={liked ? theme.colors.primary : theme.colors.textPrimary}
                            style={{ minWidth: 16 }}
                        >
                            {likeCount > 0 ? formatNumber(likeCount) : t('post.like')}
                        </AppText>
                    </TouchableOpacity>

                    {/* Reply Action */}
                    <TouchableOpacity
                        onPress={onReplyPress}
                        style={styles.actionButton}
                        accessibilityRole="button"
                        accessibilityLabel="Reply"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Icon
                            name="chat"
                            size={16}
                            color={theme.colors.textPrimary}
                        />
                        <AppText
                            variant="caption"
                            color={theme.colors.textPrimary}
                        >
                            {/* Assuming we might want to show reply count here if available, currently just icon or label if desired. 
                                Design showed icon + count. Since this is a leaf reply usually, count might be 0, but if it has children...
                                For now, consistent with design request [icon reply][count]
                            */}
                            {childCount > 0 ? formatNumber(childCount) : t('post.reply')}
                        </AppText>
                    </TouchableOpacity>
                </Row>
            </Stack>
        </Row>
    );
});

const styles = StyleSheet.create({
    container: {
        paddingVertical: spacing.md,
        paddingRight: spacing.sm,
    },
    content: {
        marginLeft: spacing.xs,
        marginRight: spacing.xs,
    },
    headerRow: {
        marginBottom: 2,
    },
    authorName: {
        fontSize: fontSize.xsPlus,
    },

    replyText: {
        fontSize: fontSize.sm,
        lineHeight: 20,
        marginBottom: spacing.xs,
        color: '#DEE3EA', // Slightly off-white for better readability if needed, or stick to theme. Using theme implicitly via AppText but ensuring standard body variant.
    },
    mediaContainer: {
        marginBottom: spacing.xs,
        marginTop: spacing.xxs,
    },
    footerRow: {
        marginTop: spacing.xxs,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
});
