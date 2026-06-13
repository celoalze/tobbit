// Chip - Cross-platform chip component
// Replaces Paper's Chip

import React from 'react';
import { View, StyleSheet, ViewStyle, Pressable, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '../typography/AppText';
import { Icon } from '../icons/Icon';
import { IconName } from '@/design/tokens/iconography';
import { spacing } from '@/design/tokens/spacing';

export interface ChipProps {
    children: React.ReactNode;
    selected?: boolean;
    onPress?: () => void;
    onClose?: () => void;
    icon?: IconName;
    disabled?: boolean;
    style?: ViewStyle;
    /**
     * Visual mode
     */
    mode?: 'flat' | 'outlined';
}

export function Chip({
    children,
    selected = false,
    onPress,
    onClose,
    icon,
    disabled = false,
    style,
    mode = 'outlined',
}: ChipProps) {
    const theme = useTheme();

    const backgroundColor = selected
        ? theme.colors.primary + '20'
        : mode === 'flat'
            ? theme.colors.surface
            : 'transparent';

    const borderColor = selected ? theme.colors.primary : theme.colors.border;
    const textColor = selected ? theme.colors.primary : theme.colors.textPrimary;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            android_ripple={
                Platform.OS === 'android'
                    ? { color: theme.colors.primary + '20', borderless: false }
                    : undefined
            }
            style={({ pressed }) => [
                styles.container,
                {
                    backgroundColor,
                    borderColor,
                    borderWidth: 1,
                    borderRadius: theme.radius.full,
                },
                Platform.OS !== 'android' && pressed && styles.pressed,
                disabled && styles.disabled,
                style,
            ]}
        >
            {icon && (
                <Icon
                    name={icon}
                    size={16}
                    color={textColor}
                    style={styles.icon}
                />
            )}
            <AppText
                variant="caption"
                style={{ color: textColor }}
            >
                {children}
            </AppText>
            {onClose && (
                <Pressable
                    onPress={onClose}
                    hitSlop={8}
                    style={styles.closeButton}
                >
                    <Icon name="dismiss" size={16} color={textColor} />
                </Pressable>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
    },
    icon: {
        marginRight: 4,
    },
    closeButton: {
        marginLeft: 4,
    },
    pressed: {
        opacity: 0.7,
    },
    disabled: {
        opacity: 0.5,
    },
});
