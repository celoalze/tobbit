import React from 'react';
import { View, StyleSheet, ViewStyle, Platform } from 'react-native';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { paneWidths } from '@/design/tokens/layout';

export type PaneType = 'navbar' | 'section' | 'page' | 'detail';

interface PaneProps {
    /** Type of pane - determines default styling */
    type: PaneType;

    /** Fixed width in pixels, or 'flex' for flexible width */
    width?: number | 'flex';

    /** Minimum width constraint */
    minWidth?: number;

    /** Maximum width constraint */
    maxWidth?: number;

    /** Whether to show the right border */
    showBorder?: boolean;

    /** Whether the pane is visible */
    visible?: boolean;

    /** Custom style overrides */
    style?: ViewStyle;

    /** Children to render inside the pane */
    children: React.ReactNode;

    /** Test ID for testing */
    testID?: string;
}

// Default widths for each pane type (sourced from design tokens)
const DEFAULT_WIDTHS: Record<PaneType, number | 'flex'> = {
    navbar: paneWidths.navbar,
    section: paneWidths.section,
    page: 'flex',
    detail: paneWidths.detail,
};

/**
 * Pane component - a container for each column in the 3-column layout.
 * 
 * Handles:
 * - Fixed or flexible widths
 * - Border styling between panes
 * - Visibility toggle (for collapsible detail pane)
 * - Scroll behavior on web
 */
export const Pane = React.memo<PaneProps>(({
    type,
    width,
    minWidth,
    maxWidth,
    showBorder = true,
    visible = true,
    style,
    children,
    testID,
}) => {
    const { theme } = useAppTheme();

    if (!visible) {
        return null;
    }

    const resolvedWidth = width ?? DEFAULT_WIDTHS[type];
    const isFlexible = resolvedWidth === 'flex';

    const containerStyle = [
        styles.container,
        {
            width: isFlexible ? undefined : resolvedWidth,
            flex: isFlexible ? 1 : undefined,
            minWidth,
            maxWidth,
            borderRightWidth: showBorder ? 1 : 0,
            borderRightColor: theme.colors.border,
            backgroundColor: theme.colors.background,
        },
        // Web-specific scrolling
        Platform.OS === 'web' && styles.webScroll,
        style,
    ].filter(Boolean) as ViewStyle[];

    return (
        <View style={containerStyle} testID={testID}>
            {children}
        </View>
    );
});

Pane.displayName = 'Pane';

const styles = StyleSheet.create({
    container: {
        height: '100%',
    },
    webScroll: {
        // @ts-ignore - web-only property
        overflowY: 'auto',
        overflowX: 'hidden',
    },
});

export default Pane;
