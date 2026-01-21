import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';

export interface CardProps extends ViewProps {
    children: React.ReactNode;
    variant?: 'elevated' | 'outlined' | 'flat';
    noPadding?: boolean;
}

export const Card = ({
    children,
    variant = 'flat',
    noPadding = false,
    style,
    ...props
}: CardProps) => {
    const theme = useTheme();

    const getBackgroundColor = () => {
        switch (variant) {
            case 'elevated':
                return theme.colors.surface;
            case 'outlined':
                return 'transparent';
            case 'flat':
            default:
                return theme.colors.surface;
        }
    };

    const getBorder = () => {
        if (variant === 'outlined') {
            return {
                borderWidth: 1,
                borderColor: theme.colors.outline || theme.colors.backdrop, // Fallback if outline not defined
            };
        }
        return {};
    };

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: getBackgroundColor(),
                    padding: noPadding ? 0 : spacing.md,
                    ...getBorder(),
                },
                style,
            ]}
            {...props}
        >
            {children}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: radius.md,
        overflow: 'hidden',
    },
});
