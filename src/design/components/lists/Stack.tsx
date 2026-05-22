import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { spacing, SpacingKey } from '@/design/tokens/spacing';

export interface StackProps extends ViewProps {
    children: React.ReactNode;
    gap?: SpacingKey;
    align?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
    justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
    flex?: number;
}

export const Stack = ({
    children,
    gap,
    align,
    justify,
    flex,
    style,
    ...props
}: StackProps) => {
    return (
        <View
            style={[
                styles.container,
                {
                    gap: gap ? spacing[gap] : undefined,
                    alignItems: align,
                    justifyContent: justify,
                    flex,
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
        flexDirection: 'column',
    },
});
