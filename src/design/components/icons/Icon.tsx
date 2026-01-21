import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import { useTheme } from '@/design/theme';
import { fontSize, FontSizeKey } from '@/design/tokens/typography';
import { Icons, IconName } from '@/design/tokens/iconography';

// Map icon size tokens to pixel values
export type IconSize = FontSizeKey | number;

export interface IconProps {
    name: IconName;
    size?: IconSize;
    color?: string;
    style?: StyleProp<ViewStyle>;
}

/**
 * Standardized Icon component.
 * Uses internal iconography system with SVG icons.
 * Uses theme tokens for sizing and color by default.
 */
export const Icon = ({
    name,
    size = 'md',
    color,
    style
}: IconProps) => {
    const theme = useTheme();

    const iconSize = typeof size === 'number'
        ? size
        : fontSize[size as FontSizeKey] || fontSize.md;

    const iconColor = color || theme.colors.textPrimary;

    const IconComponent = Icons[name];

    if (!IconComponent) {
        console.warn(`Icon "${name}" not found in iconography`);
        return null;
    }

    return (
        <View style={style}>
            <IconComponent size={iconSize} color={iconColor} />
        </View>
    );
};
