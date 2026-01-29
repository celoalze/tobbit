import React from 'react';
import { View, TouchableOpacity, ViewStyle, ScrollView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/design/theme';
import { AppBskyActorDefs } from '@atproto/api';

import { Avatar, Icon } from '@/design/components/icons';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { roundness } from '@/design/tokens/layout';
import { borderWidth } from '@/design/tokens/borders';

const MEDIA_HEIGHT = 100;
const MEDIA_ASPECT = 1.5;

interface ProfileRowProps {
    profile: AppBskyActorDefs.ProfileViewBasic | AppBskyActorDefs.ProfileView;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    subtitle?: string;
    subtitleIcon?: string;
    time?: string;
    style?: ViewStyle;
    isUnread?: boolean;
    mediaPreview?: {
        type: 'images' | 'video';
        thumbs: string[];
    };
}

export const ProfileRow = React.memo(({ profile, onPress, rightElement, subtitle, subtitleIcon, time, style, isUnread, mediaPreview }: ProfileRowProps) => {
    const theme = useTheme();
    const mediaThumbs = mediaPreview?.thumbs?.filter(Boolean) ?? [];
    const showMedia = mediaThumbs.length > 0;
    const scrollRef = React.useRef<ScrollView | null>(null);
    const dragState = React.useRef<{ x: number; y: number; scrollX: number; dragging: boolean } | null>(null);
    const touchStart = React.useRef<{ x: number; y: number } | null>(null);
    const resetScrollLock = React.useCallback(() => {
        touchStart.current = null;
    }, []);
    const handleTouchStart = React.useCallback((event: any) => {
        const { pageX, pageY } = event.nativeEvent;
        touchStart.current = { x: pageX, y: pageY };
    }, []);
    const shouldCaptureHorizontalMove = React.useCallback((event: any) => {
        if (!touchStart.current) {
            return false;
        }
        const { pageX, pageY } = event.nativeEvent;
        const dx = Math.abs(pageX - touchStart.current.x);
        const dy = Math.abs(pageY - touchStart.current.y);
        return dx > 8 && dx > dy;
    }, []);
    const handleMouseDown = React.useCallback((event: any) => {
        if (Platform.OS !== 'web') {
            return;
        }
        const { pageX, pageY } = event.nativeEvent;
        dragState.current = {
            x: pageX,
            y: pageY,
            scrollX: 0,
            dragging: true,
        };
    }, []);
    const handleScrollBeginDrag = React.useCallback((event: any) => {
        if (Platform.OS === 'web' && dragState.current) {
            dragState.current.scrollX = event.nativeEvent.contentOffset?.x ?? 0;
        }
    }, []);
    const handleMouseMove = React.useCallback((event: any) => {
        if (Platform.OS !== 'web' || !dragState.current?.dragging || !scrollRef.current) {
            return;
        }
        const { pageX, pageY } = event.nativeEvent;
        const dx = pageX - dragState.current.x;
        const dy = Math.abs(pageY - dragState.current.y);
        if (dy > 6 && dy > Math.abs(dx)) {
            return;
        }
        const nextX = Math.max(0, dragState.current.scrollX - dx);
        scrollRef.current.scrollTo({ x: nextX, animated: false });
    }, []);
    const handleMouseUp = React.useCallback(() => {
        if (Platform.OS !== 'web') {
            return;
        }
        dragState.current = null;
    }, []);

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
            style={[
                {
                    paddingHorizontal: spacing.sm,
                    paddingTop: spacing.sm,
                    paddingBottom: 0,
                    backgroundColor: 'transparent',
                    position: 'relative',
                },
                style
            ]}
        >
            <Row align="start" gap="sm">
                <Avatar uri={profile.avatar} size={40} />

                <Stack
                    style={{
                        flex: 1,
                        justifyContent: 'center',
                        paddingBottom: spacing.sm,
                    }}
                    gap="xxs"
                >
                    <Row justify="space-between" align="center">
                        <AppText variant="body" weight={isUnread ? "bold" : "regular"} numberOfLines={1} style={{ flex: 1, marginRight: spacing.xs, lineHeight: 24 }}>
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
                                color: (subtitle && isUnread !== false) ? theme.colors.text : theme.colors.textSecondary,
                                fontSize: fontSize.md,
                                flex: 1,
                                lineHeight: 24,
                            }}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                        >
                            {subtitle || `@${profile.handle}`}
                        </AppText>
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

                    {showMedia && (
                        <ScrollView
                            ref={scrollRef}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            scrollEnabled={mediaThumbs.length > 1}
                            directionalLockEnabled
                            nestedScrollEnabled
                            contentContainerStyle={{ alignItems: 'center', marginTop: spacing.xxs }}
                            onTouchStart={handleTouchStart}
                            onTouchEnd={resetScrollLock}
                            onTouchCancel={resetScrollLock}
                            onMoveShouldSetResponderCapture={shouldCaptureHorizontalMove}
                            onScrollBeginDrag={handleScrollBeginDrag}
                            onMouseDown={handleMouseDown}
                            onMouseMove={handleMouseMove}
                            onMouseUp={handleMouseUp}
                            onMouseLeave={handleMouseUp}
                        >
                            {mediaThumbs.map((uri, index) => {
                                const isLastItem = index === mediaThumbs.length - 1;
                                return (
                                    <View
                                        key={`${uri}-${index}`}
                                        style={{ position: 'relative', marginRight: isLastItem ? 0 : spacing.xxs }}
                                    >
                                        <Image
                                            source={{ uri }}
                                            style={{
                                                width: Math.round(MEDIA_HEIGHT * MEDIA_ASPECT),
                                                height: MEDIA_HEIGHT,
                                                borderRadius: roundness.lg,
                                                backgroundColor: theme.colors.surface,
                                            }}
                                            contentFit="cover"
                                            transition={150}
                                            cachePolicy="memory-disk"
                                            recyclingKey={uri}
                                        />
                                        {mediaPreview?.type === 'video' && index === 0 && (
                                            <View style={{
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                right: 0,
                                                bottom: 0,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                backgroundColor: 'theme.colors.surface',
                                                borderRadius: roundness.lg,
                                            }}>
                                                <Icon name="play-filled" size={20} color="#FFFFFF" />
                                            </View>
                                        )}
                                    </View>
                                );
                            })}
                        </ScrollView>
                    )}
                </Stack>
            </Row>
            <View
                pointerEvents="none"
                style={{
                    position: 'absolute',
                    left: spacing.sm + 40 + spacing.sm,
                    right: spacing.sm,
                    bottom: 0,
                    borderBottomWidth: borderWidth.thin,
                    borderBottomColor: theme.colors.border,
                }}
            />
        </TouchableOpacity>
    );
}, (prev, next) => {
    return (
        prev.profile.did === next.profile.did &&
        prev.profile.handle === next.profile.handle &&
        prev.profile.displayName === next.profile.displayName &&
        prev.profile.avatar === next.profile.avatar &&
        prev.subtitle === next.subtitle &&
        prev.time === next.time &&
        prev.isUnread === next.isUnread &&
        prev.subtitleIcon === next.subtitleIcon &&
        prev.mediaPreview?.type === next.mediaPreview?.type &&
        (prev.mediaPreview?.thumbs?.length ?? 0) === (next.mediaPreview?.thumbs?.length ?? 0) &&
        (prev.mediaPreview?.thumbs?.[0] ?? '') === (next.mediaPreview?.thumbs?.[0] ?? '') &&
        (prev.mediaPreview?.thumbs?.[1] ?? '') === (next.mediaPreview?.thumbs?.[1] ?? '') &&
        (prev.mediaPreview?.thumbs?.[2] ?? '') === (next.mediaPreview?.thumbs?.[2] ?? '')
    );
});
