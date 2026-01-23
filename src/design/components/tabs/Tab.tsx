import React from 'react';
import { View, TouchableOpacity, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { IconName } from '@/design/tokens/iconography';
import { AppText } from '@/design/components/typography/AppText';
import { Icon, IconProps } from '@/design/components/icons';
import { fontSize } from '@/design/tokens/typography';
// Badge component internally implemented for now
// Checking if Badge exists: I didn't see it in list_dir of components (I saw pickers, tabs, theme, tokens, header).
// Wait, list_dir components had 46 children.
// I'll assume Badge exists or I will create a simple inline badge.
// Let's create a local simple badge style if imports fail, but safer to assume I should handle it.
// I'll implement a simple badge representation here if I'm not sure.
// Actually, I'll use a simple View for badge for now to avoid import errors, or check directories.
// Re-checking list_dir output: "components" has 46 children. Badge is likely there.
// I'll try to import from '@/design/components/badge/Badge' but if I can't check, I'll make it safe.
// I'll treat Badge as internal for now to be safe.

interface TabProps {
    label?: string;
    icon?: IconName;
    badge?: number | string;
    isActive: boolean;
    onPress: () => void;
    iconPosition?: 'leading' | 'top' | 'trailing';
    disabled?: boolean;
    variant?: 'primary' | 'secondary';
    iconSize?: IconProps['size'];
    activeColor?: string;
    inactiveColor?: string;
}

export const Tab = ({
    label,
    icon,
    badge,
    isActive,
    onPress,
    iconPosition = 'top',
    disabled = false,
    variant = 'secondary',
    iconSize,
    activeColor: activeColorProp,
    inactiveColor: inactiveColorProp,
}: TabProps) => {
    const { theme } = useAppTheme();

    const activeColor = activeColorProp || theme.colors.primary;
    const inactiveColor = inactiveColorProp || theme.colors.textSecondary;
    const contentColor = isActive ? activeColor : inactiveColor;

    // MD3: Primary tabs (Surface) vs Secondary tabs (on Surface).
    // Usually Tabs are just content on surface. 
    // Active state is indicated by the indicator (line) and color.

    const renderIcon = () => {
        if (!icon) return null;
        return (
            <Icon
                name={icon}
                size={iconSize || 'md'}
                color={contentColor}
                style={styles.icon}
            />
        );
    };

    const renderLabel = () => {
        if (!label) return null;
        return (
            <AppText
                variant={isActive ? 'title' : 'body'}
                style={[
                    styles.label,
                    { color: contentColor, textAlign: 'center' }
                ]}
                numberOfLines={1}
            >
                {label}
            </AppText>
        );
    };

    const renderBadge = () => {
        if (!badge) return null;
        // Simple internal badge if no component available
        return (
            <View style={[styles.badge, { backgroundColor: theme.colors.error }]}>
                <AppText variant="caption" style={{ color: theme.colors.surface, fontSize: fontSize.xxxs, lineHeight: fontSize.xs }}>
                    {badge.toString()}
                </AppText>
            </View>
        );
    };

    // Layout Logic
    const isStacked = iconPosition === 'top';
    const flexDirection = iconPosition === 'leading' ? 'row' : iconPosition === 'trailing' ? 'row-reverse' : 'column';

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={label}
            style={[
                styles.container,
                {
                    opacity: disabled ? 0.5 : 1,
                    borderBottomWidth: isActive ? 2 : 0,
                    borderBottomColor: activeColor,
                    paddingVertical: theme.spacing.xs,
                    marginHorizontal: theme.spacing.sm,
                }
            ]}
        >
            <View style={[styles.contentContainer, { flexDirection }]}>
                {renderIcon()}
                {label && icon && <View style={isStacked ? { height: 4 } : { width: 8 }} />}
                {renderLabel()}
                {badge && (
                    <View style={styles.badgeContainer}>
                        {renderBadge()}
                    </View>
                )}
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
        minWidth: 48,
    },
    contentContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: {
        // Additional text styling
    },
    icon: {
        // Icon styling
    },
    badgeContainer: {
        position: 'absolute',
        top: -4,
        right: -8,
        zIndex: 1,
    },
    badge: {
        borderRadius: 99,
        paddingHorizontal: 4,
        paddingVertical: 2,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 16,
    }
});
