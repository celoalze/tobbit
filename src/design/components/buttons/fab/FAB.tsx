import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';

export interface FABProps {
    /**
     * Name of the icon to display.
     */
    icon: IconName;

    /**
     * Callback when the FAB is pressed.
     */
    onPress: () => void;

    /**
     * Optional label for extended FAB (not fully implemented in this base version but prepared).
     */
    label?: string;

    /**
     * Color variant of the FAB.
     * @default 'primary'
     */
    variant?: 'primary' | 'surface' | 'secondary';

    /**
     * Size of the FAB.
     * @default 'normal'
     */
    size?: 'small' | 'normal' | 'large';

    /**
     * Custom style override.
     * Useful for adjusting position (bottom/right).
     */
    style?: StyleProp<ViewStyle>;

    /**
     * Icon color override.
     * If not provided, it will use the default contrast color for the variant.
     */
    iconColor?: string;

    /**
     * Whether the FAB is disabled.
     */
    disabled?: boolean;
}

/**
 * FAB (Floating Action Button) component.
 * 
 * Standard circular float button fixed to the bottom-right by default.
 * Customizable via props.
 * 
 */
export const FAB = ({
    icon,
    onPress,
    variant = 'surface', // Changed default to surface
    size = 'normal',
    style,
    iconColor,
    disabled = false,
}: FABProps) => {
    const theme = useTheme();

    const dimensions = useMemo(() => {
        switch (size) {
            case 'small': return 40;
            case 'large': return 96;
            case 'normal':
            default: return 56;
        }
    }, [size]);

    const iconSize = useMemo(() => {
        switch (size) {
            case 'small': return 20; // roughly 24px icon
            case 'large': return 32; // roughly 36px icon
            case 'normal':
            default: return 24;
        }
    }, [size]);

    const backgroundColor = useMemo(() => {
        if (disabled) return theme.colors.border; // or a disabled specific color
        switch (variant) {
            case 'surface': return theme.colors.surface;
            case 'secondary': return theme.colors.textSecondary; // Example mapping, adjust as needed
            case 'primary':
            default: return theme.colors.primary;
        }
    }, [variant, theme, disabled]);

    const contentColor = useMemo(() => {
        if (iconColor) return iconColor;
        // If variant is surface, default to primary color for icon, otherwise white
        if (variant === 'surface') return theme.colors.textPrimary;
        return '#FFFFFF'; // Assuming primary/secondary are dark/colorful enough for white text
    }, [iconColor, variant, theme]);

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            activeOpacity={0.8}
            style={[
                styles.container,
                {
                    width: dimensions,
                    height: dimensions,
                    borderRadius: size === 'large' ? radius.xl : radius.full, // Large FABs sometimes squarish in M3, but circle is safe default
                    backgroundColor,
                    // Default Positioning
                    position: 'absolute',
                    right: spacing.md,
                    bottom: spacing.md,

                    // Flat design visibility adjustments
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                },
                style,
            ]}
        >
            <Icon
                name={icon}
                size={iconSize}
                color={contentColor}
            />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999, // Ensure it floats on top
    },
});
