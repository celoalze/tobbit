import React, { useMemo } from 'react';
import { View, Platform, StyleSheet } from 'react-native';

import { Pane } from './Pane';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { APP_NAME } from '@/core/config';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/design/components/icons';
import { useLayout } from '@/core/contexts/LayoutContext';
import { SECTION_REGISTRY } from '@/layout/sections';

interface PagePaneProps {
    /** Children to render (page content from Slot) */
    children: React.ReactNode;
    /** Whether to show the placeholder overlay (no detail selected) */
    showPlaceholder?: boolean;
    /** Whether to show the right border (true when DetailPane is visible) */
    showBorder?: boolean;
}

/**
 * PagePane renders the main content area (center column on desktop).
 * 
 * IMPORTANT: Always renders children (Slot) to maintain expo-router state.
 * The placeholder is shown as an overlay ON TOP of children when needed,
 * rather than replacing them - this ensures the Slot stays mounted.
 * 
 * Content is constrained to paneWidths.pageMaxWidth and centered to prevent
 * text from stretching infinitely on wide monitors.
 */
export const PagePane = React.memo<PagePaneProps>(({
    children,
    showPlaceholder = false,
    showBorder = false,
}) => {
    const { theme } = useAppTheme();
    const { t } = useTranslation();
    const { activeSection } = useLayout();

    // Placeholder por seção ativa — copy vem do SECTION_REGISTRY (WhatsApp-style).
    const state = useMemo(() => {
        const def = SECTION_REGISTRY[activeSection] ?? SECTION_REGISTRY.inbox;
        const ph = def.placeholder;
        const title =
            ph.titleKey === 'navigation.welcomeApp'
                ? t('navigation.welcomeApp', { appName: APP_NAME })
                : t(ph.titleKey) || ph.titleFallback;
        return {
            icon: ph.icon,
            title,
            description: (ph.descKey ? t(ph.descKey) : '') || ph.descFallback,
        };
    }, [activeSection, t]);

    return (
        <Pane
            type="page"
            width="flex"
            showBorder={showBorder}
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

            {/* Placeholder overlay - clean minimalist WhatsApp style empty state */}
            {showPlaceholder && (
                <View style={[styles.placeholder, { backgroundColor: theme.colors.background }]}>
                    <View style={styles.placeholderContent}>
                        {/* Minimal Icon */}
                        <View style={styles.iconWrapper}>
                            <Icon name={state.icon as any} size={64} color={theme.colors.textPrimary} style={{ opacity: 0.8 } as any} />
                        </View>

                        {/* Title */}
                        <AppText variant="h3" style={[styles.title, { color: theme.colors.textPrimary }]}>
                            {state.title}
                        </AppText>
                        
                        {/* Description */}
                        <AppText variant="body" style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                            {state.description}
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
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    placeholderContent: {
        padding: spacing.xl,
        alignItems: 'center',
        maxWidth: 400,
        width: '100%',
    },
    iconWrapper: {
        marginBottom: spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: spacing.xs,
        fontSize: 20,
    },
    subtitle: {
        textAlign: 'center',
        lineHeight: 20,
        fontSize: 14,
    },
});

export default PagePane;

