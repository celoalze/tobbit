import React from 'react';
import { View, StyleSheet, ScrollView, ViewProps, StatusBar } from 'react-native';
import { useTheme } from '@/design/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/design/tokens/spacing';

export interface ScreenProps extends ViewProps {
    children: React.ReactNode;
    /**
     * If true, renders a ScrollView. If false, renders a regular View.
     * Default: false
     */
    scrollable?: boolean;
    /**
     * If true, removes default horizontal padding.
     * Default: false
     */
    noPadding?: boolean;
    /**
     * Safe area edges to apply padding to.
     * Default: ['top', 'left', 'right'] (bottom is often handled by content or tabs)
     */
    safeAreaEdges?: ('top' | 'right' | 'bottom' | 'left')[];
    /**
     * Background color override.
     */
    backgroundColor?: string;
}

export const Screen = ({
    children,
    scrollable = false,
    noPadding = false,
    safeAreaEdges = ['top', 'left', 'right'], // Default to standard safe area
    backgroundColor,
    style,
    ...props
}: ScreenProps) => {
    const theme = useTheme();
    const insets = useSafeAreaInsets();

    const bg = backgroundColor || theme.colors.background;

    const contentStyle = [
        styles.container,
        !noPadding && styles.padding,
        style,
    ];

    // Helper to get safe area style manually if needed, 
    // though SafeAreaView is often cleaner for the outer wrapper.
    // However, we might want more control.
    // Let's use a View with manual padding from insets for maximum control vs SafeAreaView

    const safeStyle = {
        paddingTop: safeAreaEdges.includes('top') ? insets.top : 0,
        paddingBottom: safeAreaEdges.includes('bottom') ? insets.bottom : 0,
        paddingLeft: safeAreaEdges.includes('left') ? insets.left : 0,
        paddingRight: safeAreaEdges.includes('right') ? insets.right : 0,
        backgroundColor: bg,
        flex: 1,
    };

    const Wrapper = scrollable ? ScrollView : View;
    const wrapperProps = scrollable ? {
        contentContainerStyle: [
            contentStyle,
            // If scrollable, bottom padding should be in content container
            { paddingBottom: (safeAreaEdges.includes('bottom') ? insets.bottom : 0) + (noPadding ? 0 : spacing.lg) }
        ],
        style: { flex: 1, backgroundColor: bg }
    } : {
        style: [contentStyle, safeStyle]
    };

    if (scrollable) {
        return (
            <View style={{ flex: 1, backgroundColor: bg }}>
                <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} backgroundColor={bg} />
                {/* We apply top safe area to outer view if scrollable 
                 so header doesn't get cut off, or we can handle it inside.
                 Common pattern: Outer view handles safe area, ScrollView inside.
              */}
                <View style={{
                    flex: 1,
                    marginTop: safeAreaEdges.includes('top') ? insets.top : 0,
                    marginBottom: safeAreaEdges.includes('bottom') ? 0 : 0, // Bottom handled by content inset usually
                    marginLeft: safeAreaEdges.includes('left') ? insets.left : 0,
                    marginRight: safeAreaEdges.includes('right') ? insets.right : 0,
                }}>
                    <ScrollView
                        contentContainerStyle={[
                            styles.container,
                            !noPadding && styles.padding,
                            { paddingBottom: safeAreaEdges.includes('bottom') ? insets.bottom + spacing.xl : spacing.xl },
                            style
                        ]}
                        {...(props as any)}
                    >
                        {children}
                    </ScrollView>
                </View>
            </View>
        )
    }

    return (
        <View style={safeStyle} {...props}>
            <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} backgroundColor={bg} />
            <View style={[styles.container, !noPadding && styles.padding, style]}>
                {children}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    padding: {
        paddingHorizontal: spacing.xs,
    },
});
