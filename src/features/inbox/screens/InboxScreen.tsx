import React, { useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTheme } from '@/design/theme';
import { Menu, MenuItem } from '@/design/components/menus';
import { TouchableOpacity, View } from 'react-native';
import { Icon } from '@/design/components/icons';

import { SeoHead } from '@/core/utils/SeoHead';
import { Screen } from '@/design/components/navigation';
import { Header } from '@/design/components/header';
import { InboxLogic } from '../components/InboxLogic';
import { APP_NAME } from '@/core/config';
import { InboxFilterBar } from '@/features/inbox/components/InboxFilterBar';

import { useInboxFilter } from '@/features/inbox/hooks/useInboxFilter';
import { useSession } from '@/core/state/session';
import { useSnackbar } from '@/design/components/snackbar';
import { useComposer } from '@/core/contexts/ComposerContext';

interface InboxScreenProps {
    /**
     * When true, skips the Screen wrapper (used when embedded in SectionPane desktop layout)
     */
    embedded?: boolean;
}

export const InboxScreen = ({ embedded = false }: InboxScreenProps = {}) => {
    const { t } = useTranslation();
    const router = useRouter();
    const theme = useTheme();
    const [menuVisible, setMenuVisible] = useState(false);
    const feedRef = useRef<any>(null);
    const { selectedFeed, setSelectedFeed, isLoaded } = useInboxFilter();
    const { refreshReadStateNow } = useSession();
    const { showSnackbar } = useSnackbar();
    const { openComposer } = useComposer();

    const openMenu = () => setMenuVisible(true);
    const closeMenu = () => setMenuVisible(false);

    const handleMarkAllRead = () => {
        if (feedRef.current?.markAllAsReadInFeed) {
            feedRef.current.markAllAsReadInFeed();
        } else {
            feedRef.current?.markAllAsRead();
        }
        showSnackbar({
            message: t('feed.markAllAsReadSuccess'),
        });
        closeMenu();
    };

    useFocusEffect(
        useCallback(() => {
            refreshReadStateNow?.();
        }, [refreshReadStateNow])
    );

    const renderFeed = () => {
        if (selectedFeed === 'following') {
            return (
                <InboxLogic
                    ref={feedRef}
                    type="timeline"
                    showFollowButton={false}
                />
            );
        }

        if (selectedFeed.includes('app.bsky')) {
            const isList = selectedFeed.includes('app.bsky.graph.list');
            return (
                <View style={{ flex: 1 }}>
                    <InboxLogic
                        ref={feedRef}
                        type={isList ? 'list' : 'feed'}
                        feedUri={selectedFeed}
                        showFollowButton={false}
                    />
                </View>
            );
        }

        return (
            <InboxLogic
                ref={feedRef}
                type="timeline"
                showFollowButton={false}
            />
        );
    };

    if (!isLoaded) {
        if (embedded) {
            return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
        }
        return <Screen noPadding><View style={{ flex: 1, backgroundColor: theme.colors.background }} /></Screen>;
    }

    // Content that's shared between embedded and standalone modes
    const feedContent = (
        <>
            <SeoHead
                title={`${t('navigation.inbox')} - ${APP_NAME}`}
                description={t('feed.seoDescription')}
            />

            <View>
                <Header
                    title={t('navigation.inbox')}
                    searchInput={{
                        placeholder: t('common.search'),
                        onPress: () => router.push('/search?autofocus=true'),
                    }}
                    variant="large"
                    rightContent={
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <TouchableOpacity
                                onPress={() => openComposer()}
                                style={{
                                    padding: theme.spacing.sm,
                                    marginRight: theme.spacing.xs,
                                    cursor: 'pointer' as any,
                                }}
                                accessibilityLabel={t('navigation.create')}
                                accessibilityRole="button"
                            >
                                <Icon name="plus" size={24} color={theme.colors.textPrimary} style={{ pointerEvents: 'none' } as any} />
                            </TouchableOpacity>
                            <Menu
                                visible={menuVisible}
                                onDismiss={closeMenu}
                                anchor={
                                    <TouchableOpacity
                                        onPress={openMenu}
                                        style={{
                                            padding: theme.spacing.sm,
                                            cursor: 'pointer' as any,
                                        }}
                                        accessibilityLabel={t('feed.options') || 'Options'}
                                        accessibilityRole="button"
                                    >
                                        <Icon name="more-vertical" size={24} color={theme.colors.textPrimary} style={{ pointerEvents: 'none' } as any} />
                                    </TouchableOpacity>
                                }
                            >
                                <MenuItem onPress={() => { router.push('/lists'); closeMenu(); }} title={t('navigation.lists')} leadingIcon="list" />
                                <MenuItem onPress={() => { router.push('/bookmarks'); closeMenu(); }} title={t('navigation.bookmarks')} leadingIcon="bookmark" />
                                <MenuItem onPress={() => { router.push('/liked'); closeMenu(); }} title={t('navigation.liked')} leadingIcon="heart" />
                                <MenuItem onPress={() => { router.push('/settings'); closeMenu(); }} title={t('navigation.settings')} leadingIcon="settings" />
                                <MenuItem onPress={handleMarkAllRead} title={t('feed.markAllAsRead')} leadingIcon="checkmark-circle" />
                            </Menu>
                        </View>
                    }
                />

                <View style={{ backgroundColor: theme.colors.background }}>
                    <InboxFilterBar
                        selectedFeed={selectedFeed}
                        onSelectFeed={setSelectedFeed}
                    />
                </View>
            </View>

            <View style={{ flex: 1 }}>
                {renderFeed()}
            </View>
        </>
    );

    // When embedded (inside SectionPane), skip the Screen wrapper to avoid layout issues
    if (embedded) {
        return (
            <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
                {feedContent}
            </View>
        );
    }

    // Standalone mode with Screen wrapper (for mobile / direct route access)
    return (
        <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
            {feedContent}
        </Screen>
    );
};

export default InboxScreen;
