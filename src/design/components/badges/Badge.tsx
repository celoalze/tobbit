import React from 'react';
import { View, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { AppText } from '../typography/AppText';

export interface BadgeProps {
    content?: string | number;
    style?: ViewStyle;
    textStyle?: TextStyle;
    variant?: 'primary' | 'secondary' | 'error';
    size?: 'sm' | 'md';
}

export const Badge = ({
    content,
    style,
    textStyle,
    variant = 'primary',
    size = 'md',
}: BadgeProps) => {
    const theme = useTheme();

    let backgroundColor = theme.colors.primary;
    let textColor = theme.colors.onPrimary || '#FFFFFF';

    if (variant === 'error') {
        backgroundColor = theme.colors.error;
        textColor = theme.colors.onError || '#FFFFFF';
    } else if (variant === 'secondary') {
        backgroundColor = theme.colors.surface;
        textColor = theme.colors.onSurface || theme.colors.textPrimary;
    }

    const isSmall = size === 'sm';
    const badgeSize = isSmall ? 8 : 18;
    const badgeRadius = isSmall ? 4 : radius.full;

    if (isSmall) {
        return (
            <View
                style={[
                    styles.dot,
                    {
                        width: badgeSize,
                        height: badgeSize,
                        borderRadius: badgeRadius,
                        backgroundColor,
                    },
                    style,
                ]}
            />
        );
    }

    return (
        <View
            style={[
                styles.badge,
                {
                    minWidth: badgeSize,
                    height: badgeSize,
                    borderRadius: badgeRadius,
                    backgroundColor,
                    paddingHorizontal: spacing.xxs,
                },
                style,
            ]}
        >
            {content !== undefined && (
                <AppText
                    variant="caption"
                    style={[
                        styles.text,
                        {
                            color: textColor,
                            fontSize: fontSize.xxxs,
                            fontWeight: fontWeight.bold,
                        },
                        textStyle,
                    ]}
                >
                    {content}
                </AppText>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    badge: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    dot: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    text: {
        textAlign: 'center',
        lineHeight: 10,
    },
});
