import React from 'react';
import { View, Platform, StyleSheet } from 'react-native';

import { Pane } from './Pane';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { APP_NAME } from '@/core/config';
import { useTranslation } from 'react-i18next';

interface PagePaneProps {
    /** Children to render (page content from Slot) */
    children: React.ReactNode;
    /** Whether to show the placeholder overlay (no detail selected) */
    showPlaceholder?: boolean;
}

/**
 * PagePane renders the main content area (center/right column on desktop).
 * 
 * IMPORTANT: Always renders children (Slot) to maintain expo-router state.
 * The placeholder is shown as an overlay ON TOP of children when needed,
 * rather than replacing them - this ensures the Slot stays mounted.
 */
export const PagePane = React.memo<PagePaneProps>(({
    children,
    showPlaceholder = false,
}) => {
    const { theme } = useAppTheme();
    const { t } = useTranslation();

    return (
        <Pane
            type="page"
            width="flex"
            showBorder={false}
            testID="page-pane"
        >
            {/* Always render children (Slot) to maintain router state */}
            <View
                nativeID="main-content"
                style={[
                    styles.content,
                    Platform.OS === 'web' && styles.webScroll,
                    // Hide visually but keep mounted when placeholder is shown
                    showPlaceholder && styles.hidden
                ]}
            >
                {children}
            </View>

            {/* Placeholder overlay - shown on top when no detail selected */}
            {showPlaceholder && (
                <View style={[styles.placeholder, { backgroundColor: theme.colors.surface }]}>
                    <View style={styles.placeholderContent}>
                        <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
                            {t('navigation.welcomeApp', { appName: APP_NAME })}
                        </AppText>
                        <AppText variant="body" color={theme.colors.textSecondary}>
                            {t('navigation.selectConversation')}
                        </AppText>
                    </View>
                </View>
            )}
        </Pane>
    );
});

PagePane.displayName = 'PagePane';

const styles = StyleSheet.create({
    content: {
        flex: 1,
        width: '100%',
    },
    webScroll: {
        // @ts-ignore - web-only properties
        overflowY: 'auto',
        overflowX: 'hidden',
    },
    hidden: {
        position: 'absolute',
        opacity: 0,
        pointerEvents: 'none',
        width: 0,
        height: 0,
        overflow: 'hidden',
    },
    placeholder: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
    placeholderContent: {
        padding: spacing.xl,
        alignItems: 'center',
        opacity: 0.6,
    },
});

export default PagePane;
