// IconButton - Cross-platform replacement for Paper's IconButton
// Icon wrapped in a Pressable with proper hitbox

import React from 'react';
import { Pressable, StyleSheet, ViewStyle, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '../icons/Icon';
import { IconName } from '@/design/tokens/iconography';

export interface IconButtonProps {
    icon: IconName;
    onPress?: () => void;
    size?: number;
    iconColor?: string;
    containerColor?: string;
    style?: ViewStyle;
    disabled?: boolean;
    accessibilityLabel?: string;
}

export function IconButton({
    icon,
    onPress,
    size = 24,
    iconColor,
    containerColor,
    style,
    disabled = false,
    accessibilityLabel,
}: IconButtonProps) {
    const theme = useTheme();

    const color = iconColor || theme.colors.textPrimary;
    // WCAG 2.5.8: alvo mínimo 44px (crítico em devices fracos/touch impreciso).
    // Centralizado aqui — todos os IconButtons do app herdam.
    const hitboxSize = Math.max(44, size + theme.spacing.sm); // Add padding around icon

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityLabel={accessibilityLabel}
            accessibilityRole="button"
            android_ripple={
                Platform.OS === 'android'
                    ? {
                        color: theme.colors.primary + '20',
                        borderless: true,
                    }
                    : undefined
            }
            style={({ pressed }) => [
                styles.container,
                {
                    width: hitboxSize,
                    height: hitboxSize,
                    borderRadius: hitboxSize / 2,
                    backgroundColor: containerColor || 'transparent',
                },
                Platform.OS !== 'android' && pressed && styles.pressed,
                disabled && styles.disabled,
                style,
            ]}
        >
            <Icon name={icon} size={size} color={color} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.7,
    },
    disabled: {
        opacity: 0.5,
    },
});
