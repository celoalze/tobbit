import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { spacing, SpacingKey } from '@/design/tokens/spacing';

export interface RowProps extends ViewProps {
    children: React.ReactNode;
    gap?: SpacingKey;
    align?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
    justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
    wrap?: boolean;
}

export const Row = ({
    children,
    gap,
    align = 'center',
    justify,
    wrap,
    style,
    ...props
}: RowProps) => {
    return (
        <View
            style={[
                styles.container,
                {
                    gap: gap ? spacing[gap] : undefined,
                    alignItems: align,
                    justifyContent: justify,
                    flexWrap: wrap ? 'wrap' : 'nowrap',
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
        flexDirection: 'row',
    },
});
