import React, { useMemo } from 'react';
import { View, TouchableOpacity, ViewStyle } from 'react-native';
import { useTheme } from '@/design/theme';
import { Image } from 'expo-image';
import { AppBskyActorDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedGallery } from '@atproto/api';

import { Avatar } from '@/design/components/icons';
import { Row, Stack, AppText } from '@/design/components';
import { Icon } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

interface PostRowProps {
    profile: AppBskyActorDefs.ProfileViewBasic | AppBskyActorDefs.ProfileView;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    subtitle?: string;
    subtitleIcon?: string;
    time?: string;
    style?: ViewStyle;
    embed?: any; // Accepting the raw embed object
}

// Helper to extract preview data from embed
const getEmbedPreview = (embed: any) => {
    if (!embed) return null;

    let thumb: string | undefined;
    let isVideo = false;

    // Helper functions within scope or loose logic
    // We reuse the robust logic logic here
    const hasImage = (e: any) => AppBskyEmbedImages.isView(e) || ((e as any)?.$type === 'app.bsky.embed.images#view');
    const hasGallery = (e: any) => AppBskyEmbedGallery.isView(e) || ((e as any)?.$type === 'app.bsky.embed.gallery#view');
    const hasVideo = (e: any) => AppBskyEmbedVideo.isView(e) || ((e as any)?.$type === 'app.bsky.embed.video#view');
    const hasExternal = (e: any) => AppBskyEmbedExternal.isView(e) || ((e as any)?.$type === 'app.bsky.embed.external#view');
    const hasRecordWithMedia = (e: any) => AppBskyEmbedRecordWithMedia.isView(e) || ((e as any)?.$type === 'app.bsky.embed.recordWithMedia#view');

    if (hasImage(embed)) {
        thumb = embed.images?.[0]?.thumb;
    } else if (hasGallery(embed)) {
        thumb = embed.items?.[0]?.thumbnail;
    } else if (hasVideo(embed)) {
        thumb = embed.thumbnail;
        isVideo = true;
    } else if (hasExternal(embed)) {
        thumb = embed.external?.thumb;
    } else if (hasRecordWithMedia(embed)) {
        const media = embed.media;
        if (hasImage(media)) {
            thumb = media.images?.[0]?.thumb;
        } else if (hasGallery(media)) {
            thumb = media.items?.[0]?.thumbnail;
        } else if (hasVideo(media)) {
            thumb = media.thumbnail;
            isVideo = true;
        } else if (hasExternal(media)) {
            thumb = media.external?.thumb;
        }
    }

    if (!thumb) return null;
    return { thumb, isVideo };
};

export const PostRow = React.memo(({ profile, onPress, rightElement, subtitle, subtitleIcon, time, style, embed }: PostRowProps) => {
    const theme = useTheme();

    // Memoize the preview extraction and optimization
    const preview = useMemo(() => {
        const raw = getEmbedPreview(embed);
        if (!raw) return null;

        // Optimization: For images, use 'avatar_thumbnail' (128x128) instead of 'feed_thumbnail' (larger)
        // Only for images, as video thumbnails might not support this path.
        if (!raw.isVideo && raw.thumb.includes('/feed_thumbnail/')) {
            const optimized = raw.thumb.replace('/feed_thumbnail/', '/avatar_thumbnail/');
            return { ...raw, optimized, original: raw.thumb };
        }

        return { ...raw, optimized: undefined as string | undefined, original: raw.thumb };
    }, [embed]);

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
            style={[
                {
                    padding: spacing.sm,
                    backgroundColor: 'transparent'
                },
                style
            ]}
        >
            <Row align="center" gap="sm">
                <Avatar uri={profile.avatar} size={48} />

                <Stack style={{ flex: 1, justifyContent: 'center' }} gap="xxs">
                    <Row justify="space-between" align="center">
                        <AppText variant="body" weight="bold" numberOfLines={1} style={{ flex: 1, marginRight: spacing.xs, lineHeight: 24 }}>
                            {profile.displayName || profile.handle}
                        </AppText>
                        {time && (
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary, fontSize: fontSize.xs }}>
                                {time}
                            </AppText>
                        )}
                    </Row>

                    <Row align="center" justify="space-between">
                        {subtitleIcon && (
                            <View style={{ marginRight: spacing.xxs, justifyContent: 'center' }}>
                                <Icon name={subtitleIcon as any} size={16} color={theme.colors.textSecondary} />
                            </View>
                        )}
                        <AppText
                            variant="body"
                            style={{
                                color: subtitle ? theme.colors.textPrimary : theme.colors.textSecondary,
                                fontSize: fontSize.sm,
                                flex: 1,
                                lineHeight: 24,
                            }}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                        >
                            {subtitle || `@${profile.handle}`}
                        </AppText>
                        {rightElement}
                    </Row>
                </Stack>

                {preview && (
                    <View style={{ marginLeft: spacing.sm, flexShrink: 0 }}>
                        <Image
                            source={preview.optimized ? [
                                { uri: preview.optimized }, // Try optimized first
                                { uri: preview.original }   // Fallback to original
                            ] : { uri: preview.original }}
                            style={{
                                width: 56,
                                height: 56,
                                borderRadius: 8,
                                backgroundColor: theme.colors.surface
                            }}
                            contentFit="cover"
                            transition={200}
                            cachePolicy="memory-disk"
                            recyclingKey={preview.original}
                        />
                        {preview.isVideo && (
                            <View style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                justifyContent: 'center',
                                alignItems: 'center',
                                backgroundColor: 'rgba(0,0,0,0.3)',
                                borderRadius: 8
                            }}>
                                <Icon name="play" size={24} color="white" />
                            </View>
                        )}
                    </View>
                )}
            </Row>
        </TouchableOpacity>
    );
});
