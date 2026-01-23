import React from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { AppText } from '@/design/components/typography/AppText';
import { Icon, IconSize } from '../icons/Icon';
import { IconName } from '@/design/tokens/iconography';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
    label?: string;
    onPress: () => void;
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: IconName;
    disabled?: boolean;
    loading?: boolean;
    style?: ViewStyle;
    labelStyle?: TextStyle;
    textColor?: string;
    fullWidth?: boolean;
}

export const Button = ({
    label,
    onPress,
    variant = 'primary',
    size = 'md',
    icon,
    disabled = false,
    loading = false,
    style,
    labelStyle,
    textColor: textColorProp,
    fullWidth = false,
}: ButtonProps) => {
    const theme = useTheme();

    // Size styles
    const paddingVertical = size === 'sm' ? spacing.xs : size === 'lg' ? spacing.md : spacing.sm; // md default
    const paddingHorizontal = size === 'sm' ? spacing.md : size === 'lg' ? spacing.xl : spacing.lg;

    // Variant styles
    let backgroundColor = theme.colors.primary;
    let borderColor = 'transparent';
    let textColor = theme.colors.onPrimary || '#fff'; // fallback if onPrimary missing, but usually exists
    let borderWidth = 0;

    switch (variant) {
        case 'secondary':
            backgroundColor = theme.colors.surface; // Used standard surface instead of surfaceVariant
            textColor = theme.colors.onSurface || theme.colors.textPrimary;
            break;
        case 'outline':
            backgroundColor = 'transparent';
            borderColor = theme.colors.outline || theme.colors.textSecondary;
            borderWidth = 1;
            textColor = theme.colors.primary;
            break;
        case 'ghost':
            backgroundColor = 'transparent';
            textColor = theme.colors.primary;
            break;
        case 'danger':
            backgroundColor = theme.colors.error;
            textColor = theme.colors.onError || '#fff';
            break;
    }

    if (disabled) {
        backgroundColor = theme.colors.disabled || '#e0e0e0';
        textColor = theme.colors.onDisabled || '#a0a0a0';
        borderColor = 'transparent';
    }

    if (!disabled && textColorProp) {
        textColor = textColorProp;
    }

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled || loading}
            activeOpacity={0.7}
            style={[
                styles.button,
                {
                    backgroundColor,
                    borderColor,
                    borderWidth,
                    paddingVertical,
                    paddingHorizontal,
                    borderRadius: radius.md * 3, // Capsule shape usually preferred for modern buttons
                    opacity: disabled ? 0.6 : 1,
                    width: fullWidth ? '100%' : undefined,
                    alignSelf: fullWidth ? 'auto' : 'flex-start',
                },
                style
            ]}
        >
            {loading ? (
                <ActivityIndicator size="small" color={textColor} />
            ) : (
                <>
                    {icon && (
                        <Icon
                            name={icon}
                            size={size === 'sm' ? 16 : 20}
                            color={textColor}
                            style={{ marginRight: label ? spacing.xs : 0 }}
                        />
                    )}
                    {label && (
                        <AppText
                            variant={size === 'sm' ? 'caption' : 'body'}
                            style={[
                                {
                                    color: textColor,
                                    fontWeight: '600',
                                    textAlign: 'center'
                                },
                                labelStyle
                            ]}
                        >
                            {label}
                        </AppText>
                    )}
                </>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    }
});
