import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { AppBskyEmbedImages, AppBskyEmbedVideo } from '@atproto/api';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons/Icon';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { roundness } from '@/design/tokens/layout';
import { fontSize } from '@/design/tokens/typography';

/**
 * ReplyMedia - Compact media preview for replies
 * Shows small thumbnails for images/videos with tap to expand
 */

interface ReplyMediaProps {
    images?: AppBskyEmbedImages.ViewImage[];
    video?: AppBskyEmbedVideo.View;
    onPress?: () => void;
}

const MEDIA_SIZE = 80;

export const ReplyMedia = React.memo(function ReplyMedia({
    images,
    video,
    onPress,
}: ReplyMediaProps) {
    const theme = useTheme();

    // Video Preview
    if (video) {
        return (
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.8}
                style={[styles.container, { backgroundColor: theme.colors.surfaceVariant }]}
                accessibilityRole="button"
                accessibilityLabel="Video thumbnail, tap to play"
            >
                <Image
                    source={{ uri: video.thumbnail }}
                    style={styles.media}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                />
                <View style={styles.playOverlay}>
                    <View style={styles.playIcon}>
                        <Icon name="play-circle" size={32} color="rgba(255,255,255,0.9)" />
                    </View>
                </View>
            </TouchableOpacity>
        );
    }

    // Single Image Preview
    if (images && images.length === 1) {
        return (
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.8}
                style={[styles.container, { backgroundColor: theme.colors.surfaceVariant }]}
                accessibilityRole="image"
                accessibilityLabel={images[0].alt || "Image attachment"}
            >
                <Image
                    source={[{ uri: images[0].thumb }, { uri: images[0].fullsize }]}
                    style={styles.media}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                />
            </TouchableOpacity>
        );
    }

    // Multiple Images Preview (show first image with count badge)
    if (images && images.length > 1) {
        return (
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.8}
                style={[styles.container, { backgroundColor: theme.colors.surfaceVariant }]}
                accessibilityRole="button"
                accessibilityLabel={`Gallery with ${images.length} images`}
            >
                <Image
                    source={[{ uri: images[0].thumb }, { uri: images[0].fullsize }]}
                    style={styles.media}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                />
                <View style={styles.countBadge}>
                    <Icon name="image-multiple" size={12} color="#fff" />
                    <AppText variant="caption" style={styles.countText}>
                        +{images.length - 1}
                    </AppText>
                </View>
            </TouchableOpacity>
        );
    }

    return null;
});

const styles = StyleSheet.create({
    container: {
        width: MEDIA_SIZE,
        height: MEDIA_SIZE,
        borderRadius: roundness.md,
        overflow: 'hidden',
        position: 'relative',
        marginTop: spacing.xs,
    },
    media: {
        width: '100%',
        height: '100%',
    },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    playIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    countBadge: {
        position: 'absolute',
        top: spacing.xxs,
        right: spacing.xxs,
        backgroundColor: 'rgba(0,0,0,0.7)',
        borderRadius: roundness.sm,
        paddingHorizontal: 6,
        paddingVertical: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    countText: {
        color: '#fff',
        fontSize: fontSize.xxxs,
        fontWeight: '600',
    },
});
