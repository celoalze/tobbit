import React from 'react';
import { View, ViewProps } from 'react-native';
import { spacing } from '@/design/tokens/spacing';

export interface SectionProps extends ViewProps {
    children: React.ReactNode;
    /**
     * Adds bottom margin to separate sections.
     * Defaults to undefined (no margin), can be set to true for standard 'md' spacing or specific spacing key.
     * Note: The prompt standard suggested marginBottom hacks replacement.
     * Standard section spacing usually implies vertical rhythm.
     */
    bottomSpacing?: boolean | keyof typeof spacing;
}

export const Section = ({
    children,
    bottomSpacing,
    style,
    ...props
}: SectionProps) => {
    const marginBottom =
        bottomSpacing === true
            ? spacing.xl
            : typeof bottomSpacing === 'string'
                ? spacing[bottomSpacing]
                : undefined;

    return (
        <View style={[{ marginBottom }, style]} {...props}>
            {children}
        </View>
    );
};
