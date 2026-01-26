import React from 'react';
import { View, TouchableOpacity, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/design/theme';
import { AppBskyActorDefs } from '@atproto/api';

import { Avatar, Icon } from '@/design/components/icons';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { roundness } from '@/design/tokens/layout';

const MEDIA_HEIGHT = 100;
const MEDIA_ASPECT = 1.5;
const MEDIA_MAX_ITEMS = 4;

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
            <Row align="start" gap="sm">
                <Avatar uri={profile.avatar} size={40} />

                <Stack style={{ flex: 1, justifyContent: 'center' }} gap="xxs">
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
                        <Row align="center" gap="xxs" style={{ marginTop: spacing.xxs }}>
                            {mediaThumbs.slice(0, MEDIA_MAX_ITEMS).map((uri, index) => {
                                const isLast = index === MEDIA_MAX_ITEMS - 1 && mediaThumbs.length > MEDIA_MAX_ITEMS;
                                return (
                                    <View key={`${uri}-${index}`} style={{ position: 'relative' }}>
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
                                        {isLast && (
                                            <View style={{
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                right: 0,
                                                bottom: 0,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                backgroundColor: 'rgba(0,0,0,0.45)',
                                                borderRadius: roundness.md,
                                            }}>
                                                <AppText style={{ color: '#fff', fontSize: fontSize.xxs, fontWeight: '600' }}>
                                                    +{mediaThumbs.length - MEDIA_MAX_ITEMS}
                                                </AppText>
                                            </View>
                                        )}
                                    </View>
                                );
                            })}
                        </Row>
                    )}
                </Stack>
            </Row>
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
