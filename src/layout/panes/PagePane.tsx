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

    // Contextual blank page configuration based on currently active section (Portuguese default fallback)
    const state = useMemo(() => {
        switch (activeSection) {
            case 'messages':
                return {
                    icon: 'mail-inbox', // or 'send'
                    title: t('navigation.messages') || 'Mensagens',
                    description: t('navigation.selectConversation') || 'Selecione uma conversa para começar a conversar.'
                };
            case 'search':
                return {
                    icon: 'search',
                    title: t('navigation.search') || 'Buscar',
                    description: 'Busque por perfis, posts e assuntos em toda a rede.'
                };
            case 'notifications':
                return {
                    icon: 'alert',
                    title: t('navigation.notifications') || 'Notificações',
                    description: 'Acompanhe respostas, curtidas, reposts e novas interações.'
                };
            case 'settings':
                return {
                    icon: 'settings',
                    title: t('navigation.settings') || 'Configurações',
                    description: 'Ajuste a aparência do aplicativo, conta e preferências.'
                };
            case 'you':
                return {
                    icon: 'account',
                    title: t('navigation.profile') || 'Seu Perfil',
                    description: 'Selecione opções de perfil ou visualize suas postagens.'
                };
            case 'bookmarks':
                return {
                    icon: 'bookmark',
                    title: 'Itens salvos',
                    description: 'Visualize seus posts e canais favoritados.'
                };
            case 'lists':
                return {
                    icon: 'list',
                    title: 'Listas',
                    description: 'Gerencie e veja seus feeds e listas de contas personalizadas.'
                };
            case 'liked':
                return {
                    icon: 'heart',
                    title: t('navigation.liked') || 'Curtidos',
                    description: 'Selecione uma postagem para visualizar detalhes.'
                };
            case 'inbox':
            default:
                return {
                    icon: 'mail-inbox',
                    title: t('navigation.welcomeApp', { appName: APP_NAME }),
                    description: t('navigation.selectConversation') || 'Selecione uma conversa ou feed na barra lateral.'
                };
        }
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
        ...StyleSheet.absoluteFillObject,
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

