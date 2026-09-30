import React, { useMemo } from 'react';
import { View, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/design/theme';
import { 
    AppBskyActorDefs, 
    AppBskyEmbedImages, 
    AppBskyEmbedVideo, 
    AppBskyEmbedExternal, 
    AppBskyEmbedRecordWithMedia, 
    AppBskyEmbedGallery 
} from '@atproto/api';

import { Avatar, Icon } from '@/design/components/icons';
import { Row } from './Row';
import { Stack } from './Stack';
import { AppText } from '../typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

// Helper to extract preview data from embed
const getEmbedPreview = (embed: any) => {
    if (!embed) return null;

    let thumb: string | undefined;
    let isVideo = false;
    let isGallery = false;

    const hasImage = (e: any) => AppBskyEmbedImages.isView(e) || ((e as any)?.$type === 'app.bsky.embed.images#view');
    const hasGallery = (e: any) => AppBskyEmbedGallery.isView(e) || ((e as any)?.$type === 'app.bsky.embed.gallery#view');
    const hasVideo = (e: any) => AppBskyEmbedVideo.isView(e) || ((e as any)?.$type === 'app.bsky.embed.video#view');
    const hasExternal = (e: any) => AppBskyEmbedExternal.isView(e) || ((e as any)?.$type === 'app.bsky.embed.external#view');
    const hasRecordWithMedia = (e: any) => AppBskyEmbedRecordWithMedia.isView(e) || ((e as any)?.$type === 'app.bsky.embed.recordWithMedia#view');

    if (hasImage(embed)) {
        thumb = embed.images?.[0]?.thumb;
        if (embed.images?.length > 1) isGallery = true;
    } else if (hasGallery(embed)) {
        thumb = embed.items?.[0]?.thumbnail;
        if (embed.items?.length > 1) isGallery = true;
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
        } else if (hasGallery(media)) {
            thumb = media.items?.[0]?.thumbnail;
            if (media.items?.length > 1) isGallery = true;
        } else if (hasVideo(media)) {
            thumb = media.thumbnail;
            isVideo = true;
        } else if (hasExternal(media)) {
            thumb = media.external?.thumb;
        }
    }

    if (!thumb) return null;

    // Optimization: For images, use 'avatar_thumbnail' (128x128) instead of 'feed_thumbnail' (larger)
    let optimized: string | undefined;
    if (!isVideo && thumb.includes('/feed_thumbnail/')) {
        optimized = thumb.replace('/feed_thumbnail/', '/avatar_thumbnail/');
    }

    return { original: thumb, optimized, isVideo, isGallery };
};

export interface InboxStatusProps {
    profile: AppBskyActorDefs.ProfileViewBasic | AppBskyActorDefs.ProfileView;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    avatarElement?: React.ReactNode;
    title?: string | React.ReactNode;
    subtitle?: string | React.ReactNode;
    subtitleIcon?: string;
    time?: string;
    style?: ViewStyle;
    isUnread?: boolean;
    isActive?: boolean;
    embed?: any;
    preview?: {
        original: string;
        optimized?: string;
        isVideo?: boolean;
        isGallery?: boolean;
    } | null;
    align?: 'center' | 'flex-start';
    size?: 'sm' | 'md';
    boldTitle?: boolean;
    avatarSize?: number;
    accessibilityLabel?: string;
}

export const InboxStatus = React.memo(({
    profile,
    onPress,
    rightElement,
    avatarElement,
    title,
    subtitle,
    subtitleIcon,
    time,
    style,
    isUnread,
    isActive,
    embed,
    preview,
    align,
    size,
    boldTitle,
    avatarSize = 48,
    accessibilityLabel,
}: InboxStatusProps) => {
    const theme = useTheme();

    const computedPreview = useMemo(() => {
        if (preview !== undefined) return preview;
        return getEmbedPreview(embed);
    }, [embed, preview]);

    // Align defaults to center if we have a preview, else flex-start
    const verticalAlign = align || (computedPreview ? 'center' : 'flex-start');
    
    // Size defaults to sm if we have a preview, else md
    const defaultSize = computedPreview ? 'sm' : 'md';
    const computedSize = size || defaultSize;
    const subtitleFontSize = computedSize === 'sm' ? fontSize.sm : fontSize.md;

    // Weight of display name / title
    const titleWeight = boldTitle !== undefined 
        ? (boldTitle ? 'bold' : 'regular')
        : (isUnread === false ? 'regular' : 'bold');

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
            accessibilityLabel={
                accessibilityLabel ??
                `${profile?.displayName || profile?.handle || ''}${
                    typeof subtitle === 'string' && subtitle ? `, ${subtitle}` : ''
                }${time ? `, ${time}` : ''}`
            }
            accessibilityRole="button"
            style={[
                {
                    paddingHorizontal: spacing.sm,
                    paddingTop: spacing.sm,
                    paddingBottom: verticalAlign === 'flex-start' ? 0 : spacing.sm,
                    backgroundColor: isActive ? theme.colors.surface : 'transparent',
                    position: 'relative',
                },
                style
            ]}
        >
            <Row align={verticalAlign} gap="sm">
                {avatarElement ? avatarElement : <Avatar uri={profile?.avatar} size={avatarSize} />}

                <Stack
                    style={{
                        flex: 1,
                        justifyContent: 'center',
                        paddingBottom: verticalAlign === 'flex-start' ? spacing.sm : 0,
                    }}
                    gap="xxs"
                >
                    <Row justify="space-between" align="center">
                        {title ? (
                            typeof title === 'string' ? (
                                <AppText variant="body" weight={titleWeight} numberOfLines={1} style={{ flex: 1, marginRight: spacing.xs, lineHeight: 24 }}>
                                    {title}
                                </AppText>
                            ) : (
                                title
                            )
                        ) : (
                            <AppText variant="body" weight={titleWeight} numberOfLines={1} style={{ flex: 1, marginRight: spacing.xs, lineHeight: 24 }}>
                                {profile?.displayName || profile?.handle}
                            </AppText>
                        )}
                        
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
                        
                        {subtitle ? (
                            typeof subtitle === 'string' ? (
                                <AppText
                                    variant="body"
                                    style={{
                                        color: (isUnread !== false) ? theme.colors.textPrimary : theme.colors.textSecondary,
                                        fontSize: subtitleFontSize,
                                        flex: 1,
                                        lineHeight: 24,
                                    }}
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                >
                                    {subtitle}
                                </AppText>
                            ) : (
                                subtitle
                            )
                        ) : (
                            <AppText
                                variant="body"
                                style={{
                                    color: theme.colors.textSecondary,
                                    fontSize: subtitleFontSize,
                                    flex: 1,
                                    lineHeight: 24,
                                }}
                                numberOfLines={1}
                                ellipsizeMode="tail"
                            >
                                {profile?.handle ? `@${profile.handle}` : ''}
                            </AppText>
                        )}

                        {rightElement}

                        {isUnread && (
                            <View style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: theme.colors.primary,
                                marginLeft: spacing.xs,
                            }} />
                        )}
                    </Row>
                </Stack>

                {computedPreview && (
                    <View style={{ flexShrink: 0 }}>
                        <Image
                            source={computedPreview.optimized ? [
                                { uri: computedPreview.optimized },
                                { uri: computedPreview.original }
                            ] : { uri: computedPreview.original }}
                            style={{
                                width: 56,
                                height: 56,
                                borderRadius: 8,
                                backgroundColor: theme.colors.surface
                            }}
                            contentFit="cover"
                            transition={200}
                            cachePolicy="memory-disk"
                            recyclingKey={computedPreview.original}
                        />
                        {computedPreview.isVideo && (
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
}, (prev, next) => {
    return (
        prev.profile?.did === next.profile?.did &&
        prev.profile?.handle === next.profile?.handle &&
        prev.profile?.displayName === next.profile?.displayName &&
        prev.profile?.avatar === next.profile?.avatar &&
        prev.subtitle === next.subtitle &&
        prev.title === next.title &&
        prev.time === next.time &&
        prev.isUnread === next.isUnread &&
        prev.subtitleIcon === next.subtitleIcon &&
        prev.isActive === next.isActive &&
        prev.align === next.align &&
        prev.size === next.size &&
        prev.boldTitle === next.boldTitle &&
        prev.avatarSize === next.avatarSize &&
        prev.rightElement === next.rightElement &&
        prev.avatarElement === next.avatarElement &&
        prev.embed === next.embed &&
        prev.preview?.original === next.preview?.original &&
        prev.preview?.optimized === next.preview?.optimized &&
        prev.preview?.isVideo === next.preview?.isVideo &&
        prev.preview?.isGallery === next.preview?.isGallery
    );
});
