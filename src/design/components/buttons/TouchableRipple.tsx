// TouchableRipple - Cross-platform Pressable-based replacement for Paper's TouchableRipple
// Works on Web, iOS, and Android

import React from 'react';
import {
    Pressable,
    PressableProps,
    StyleSheet,
    ViewStyle,
    Platform,
    StyleProp,
} from 'react-native';
import { useTheme } from '@/design/theme';

export interface TouchableRippleProps extends Omit<PressableProps, 'style'> {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    /**
     * Ripple color (Android) or opacity color (iOS/Web)
     */
    rippleColor?: string;
    /**
     * Whether the ripple should be borderless (Android specific)
     */
    borderless?: boolean;
    /**
     * Disable the ripple effect
     */
    disabled?: boolean;
}

export function TouchableRipple({
    children,
    style,
    rippleColor,
    borderless = false,
    disabled = false,
    onPress,
    ...props
}: TouchableRippleProps) {
    const theme = useTheme();

    const defaultRippleColor = rippleColor || theme.colors.primary + '20';

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            android_ripple={
                Platform.OS === 'android'
                    ? {
                        color: defaultRippleColor,
                        borderless,
                    }
                    : undefined
            }
            style={({ pressed }) => {
                const flattenedStyle = StyleSheet.flatten(style);
                return [
                    flattenedStyle,
                    // iOS/Web: show opacity change on press
                    Platform.OS !== 'android' && pressed && styles.pressed,
                    disabled && styles.disabled,
                ];
            }}
            {...props}
        >
            {children}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    pressed: {
        opacity: 0.7,
    },
    disabled: {
        opacity: 0.5,
    },
});
