import React from 'react';
import { View, TouchableOpacity, ViewStyle } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppBskyActorDefs } from '@atproto/api';

import { Avatar, Icon } from '@/design/components/icons';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

interface InboxProfileRowProps {
    profile: AppBskyActorDefs.ProfileViewBasic | AppBskyActorDefs.ProfileView;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    avatarElement?: React.ReactNode;
    subtitle?: string;
    subtitleIcon?: string;
    time?: string;
    style?: ViewStyle;
    isUnread?: boolean;
    isActive?: boolean;
}

export const InboxProfileRow = React.memo(({ profile, onPress, rightElement, avatarElement, subtitle, subtitleIcon, time, style, isUnread, isActive }: InboxProfileRowProps) => {
    const theme = useTheme();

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
                    backgroundColor: isActive ? theme.colors.surface : 'transparent',
                    position: 'relative',
                },
                style
            ]}
        >
            <Row align="flex-start" gap="sm">
                {avatarElement ? avatarElement : <Avatar uri={profile.avatar} size={48} />}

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
                                color: (subtitle && isUnread !== false) ? theme.colors.textPrimary : theme.colors.textSecondary,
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
        prev.isActive === next.isActive
    );
});
