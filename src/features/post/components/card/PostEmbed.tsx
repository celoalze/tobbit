import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useTheme } from '@/design/theme';
import { Image } from 'expo-image';
import { AppText, Row, Stack } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { LinearGradient } from 'expo-linear-gradient';
import { AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal } from '@atproto/api';

interface PostEmbedProps {
    icon?: IconName;
    actionText?: string;
    actionColor?: string;

    author?: {
        displayName?: string;
        handle?: string;
    };

    content?: {
        text?: string;
        title?: string;
        description?: string;
    };

    image?: string;

    onPress?: () => void;
    onLongPress?: () => void;
    style?: any;

    quote?: {
        text?: string;
        images?: any[];
        video?: AppBskyEmbedVideo.View;
        external?: AppBskyEmbedExternal.View;
        author?: {
            displayName?: string;
            handle?: string;
            avatar?: string;
        };
        indexedAt?: string;
    };
    showSidebar?: boolean;
}

export const PostEmbed = ({
    icon,
    actionText,
    actionColor,
    author,
    content,
    image,
    onPress,
    onLongPress,
    style,
    layout = 'default', // 'default' | 'cover'
    quote,
    showSidebar = true,
}: PostEmbedProps & { layout?: 'default' | 'cover' }) => {
    const theme = useTheme();

    // Defaults
    const effectiveActionColor = actionColor || theme.colors.primary;

    if (layout === 'cover') {
        const hostname = content?.description?.toLowerCase() || '';
        const faviconUrl = hostname ? `https://www.google.com/s2/favicons?domain=${hostname}&sz=64` : undefined;

        return (
            <TouchableOpacity onPress={onPress} onLongPress={onLongPress} activeOpacity={0.9} disabled={!onPress && !onLongPress}>
                <View style={[{
                    width: '100%',
                    backgroundColor: theme.colors.background,
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    overflow: 'hidden',
                }, style]}>
                    {/* Image Container 16:9 */}
                    <View style={{
                        width: '100%',
                        aspectRatio: 16 / 9,
                        backgroundColor: theme.colors.surface, // Placeholder color
                        borderTopLeftRadius: radius.lg,
                        borderTopRightRadius: radius.lg,
                        overflow: 'hidden',
                        position: 'relative',
                    }}>
                        {image ? (
                            <Image
                                source={{ uri: image }}
                                style={{ width: '100%', height: '100%' }}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                                recyclingKey={image}
                            />
                        ) : (
                            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                                <Icon name="image" size={32} color={theme.colors.textSecondary} />
                            </View>
                        )}
                    </View>

                    {/* Content Area: favicon, domain, and title */}
                    <Stack style={{ 
                        padding: spacing.sm, 
                        gap: spacing.xs,
                        borderTopWidth: 1,
                        borderTopColor: theme.colors.border,
                    }}>
                        <Row align="center" gap="xxs">
                            {faviconUrl && (
                                <Image
                                    source={{ uri: faviconUrl }}
                                    style={{ width: 16, height: 16, borderRadius: 2 }}
                                    contentFit="contain"
                                    cachePolicy="memory-disk"
                                />
                            )}
                            <AppText variant="captionMuted" style={{ fontSize: fontSize.xs }}>
                                {content?.description}
                            </AppText>
                        </Row>

                        {content?.title && (
                            <AppText 
                                style={{ 
                                    fontSize: fontSize.smPlus, 
                                    lineHeight: 18, 
                                    color: theme.colors.textPrimary,
                                    fontWeight: fontWeight.regular,
                                }} 
                                numberOfLines={2} 
                                ellipsizeMode="tail"
                            >
                                {content.title}
                            </AppText>
                        )}
                    </Stack>
                </View>
            </TouchableOpacity>
        );
    }

    if (quote) {
        const previewImage = quote.images?.[0] ? (quote.images[0].thumb || quote.images[0].thumbnail || quote.images[0].fullsize) : undefined;
        const videoThumb = quote.video?.thumbnail;
        const externalThumb = quote.external?.external?.thumb;
        const mediaThumb = previewImage || videoThumb || externalThumb;

        const displayName = quote.author?.displayName || quote.author?.handle || '';
        const handle = quote.author?.handle ? `@${quote.author.handle}` : '';
        const dateText = quote.indexedAt ? new Date(quote.indexedAt).toLocaleDateString() : '';

        return (
            <TouchableOpacity onPress={onPress} onLongPress={onLongPress} activeOpacity={0.8} disabled={!onPress && !onLongPress}>
                <View style={[
                    {
                        flexDirection: 'row',
                        backgroundColor: theme.colors.background,
                        paddingVertical: spacing.sm,
                        overflow: 'hidden',
                    },
                    style
                ]}>
                    {showSidebar && (
                        <View style={{
                            width: 2,
                            backgroundColor: theme.colors.border,
                            marginRight: spacing.xs + 4,
                            
                        }} />
                    )}

                    <Stack style={{ flex: 1, gap: spacing.xs }}>
                        {(icon || actionText) && (
                            <Row align="center" gap="xxs">
                                {icon && (
                                    <Icon
                                        name={icon}
                                        size={12}
                                        color={theme.colors.textSecondary}
                                    />
                                )}
                                {actionText && (
                                    <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                        {actionText}
                                    </AppText>
                                )}
                            </Row>
                        )}
                        {quote.text && (
                            <AppText variant="caption" numberOfLines={3} style={{ color: theme.colors.textPrimary }}>
                                {quote.text}
                            </AppText>
                        )}

                        {mediaThumb && (
                            <View style={{
                                width: '100%',
                                aspectRatio: 16 / 9,
                                borderRadius: radius.md,
                                overflow: 'hidden',
                                backgroundColor: theme.colors.surface,
                            }}>
                                <Image
                                    source={{ uri: mediaThumb }}
                                    style={{ width: '100%', height: '100%' }}
                                    contentFit="cover"
                                    cachePolicy="memory-disk"
                                    recyclingKey={mediaThumb}
                                />
                                {quote.video && (
                                    <View style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        right: 0,
                                        bottom: 0,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: 'rgba(0,0,0,0.25)',
                                    }}>
                                        <Icon name="play-filled" size={24} color="#FFFFFF" />
                                    </View>
                                )}
                            </View>
                        )}

                        <Row align="center" gap="xs">
                            {quote.author?.avatar && (
                                <Image
                                    source={{ uri: quote.author.avatar }}
                                    style={{ width: 16, height: 16, borderRadius: 8 }}
                                    contentFit="cover"
                                    cachePolicy="memory-disk"
                                    recyclingKey={quote.author.avatar}
                                />
                            )}
                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }} numberOfLines={1}>
                                {displayName || handle}
                                {handle ? ` · ${handle}` : ''}
                                {dateText ? ` · ${dateText}` : ''}
                            </AppText>
                        </Row>
                    </Stack>
                </View>
            </TouchableOpacity>
        );
    }

    // Default Layout (previously Quote/Reply style)
    return (
        <TouchableOpacity onPress={onPress} onLongPress={onLongPress} activeOpacity={0.8} disabled={!onPress && !onLongPress}>
            <View style={[{
                flexDirection: 'row',
                backgroundColor: theme.colors.background,
                borderRadius: radius.md,
                padding: spacing.sm,
                borderWidth: 1,
                borderColor: theme.colors.border,
                overflow: 'hidden',
            }, style]}>

                <Stack style={{ flex: 1, gap: 2 }}>
                    {/* Header: [Icon] [Action] [User] */}
                    {(icon || actionText || author) && (
                        <Row align="center" gap="xxs" style={{ marginBottom: 2 }}>
                            {icon && (
                                <Icon
                                    name={icon}
                                    size={14}
                                    color={effectiveActionColor}
                                />
                            )}
                            {actionText && (
                                <AppText variant="caption" weight="bold" style={{ color: effectiveActionColor }}>
                                    {actionText}
                                </AppText>
                            )}
                            {author && (
                                <AppText variant="caption" style={{ color: theme.colors.textSecondary }} numberOfLines={1}>
                                    {author.displayName || author.handle}
                                </AppText>
                            )}
                        </Row>
                    )}

                    {/* Content */}
                    {content?.title && (
                        <AppText variant="label" numberOfLines={1}>
                            {content.title}
                        </AppText>
                    )}
                    {content?.description && (
                        <AppText variant="caption" style={{ color: theme.colors.textSecondary }} numberOfLines={2}>
                            {content.description}
                        </AppText>
                    )}
                    {content?.text && (
                        <AppText variant="caption" numberOfLines={2} style={{ color: theme.colors.textSecondary }}>
                            {content.text}
                        </AppText>
                    )}
                </Stack>

                {/* Right Side Image (Thumbnail) */}
                {image && (
                    <View style={{ marginLeft: spacing.sm }}>
                        <Image
                            source={{ uri: image }}
                            style={{ width: 48, height: 48, borderRadius: radius.sm }}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            recyclingKey={image}
                        />
                    </View>
                )}
            </View>
        </TouchableOpacity>
    );
};
