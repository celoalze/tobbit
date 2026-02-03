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
import { InboxLogic } from '@/features/inbox/InboxLogic';
import { APP_NAME } from '@/core/config';
import { InboxFilterBar } from '@/features/inbox/components/InboxFilterBar';

import { useInboxFilter } from '@/features/inbox/hooks/useInboxFilter';
import { useSession } from '@/core/state/session';
import { useSnackbar } from '@/design/components/snackbar';

interface InboxScreenProps {
    /**
     * When true, skips the Screen wrapper (used when embedded in SectionPane desktop layout)
     */
    embedded?: boolean;
}

export default function InboxScreen({ embedded = false }: InboxScreenProps = {}) {
    const { t } = useTranslation();
    const router = useRouter();
    const theme = useTheme();
    const [menuVisible, setMenuVisible] = useState(false);
    const feedRef = useRef<any>(null);
    const { selectedFeed, setSelectedFeed, isLoaded } = useInboxFilter();
    const { refreshReadStateNow } = useSession();
    const { showSnackbar } = useSnackbar();

    const openMenu = () => setMenuVisible(true);
    const closeMenu = () => setMenuVisible(false);

    const handleMarkAllRead = () => {
        if (feedRef.current?.markAllAsReadInFeed) {
            feedRef.current.markAllAsReadInFeed();
        } else {
            feedRef.current?.markAllAsRead();
        }
        showSnackbar({
            message: t('feed.markAllAsReadSuccess', 'Marked all as read'),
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
                title={`${t('navigation.inbox', 'Inbox')} - ${APP_NAME}`}
                description={t('feed.seoDescription', `Latest posts from people you follow on ${APP_NAME}.`)}
            />

            <View>
                <Header
                    title={t('navigation.inbox', 'Inbox')}
                    showSearch
                    searchInput={{
                        placeholder: t('common.search'),
                        onPress: () => router.push('/search?autofocus=true'),
                    }}
                    variant="large"
                    rightContent={
                        <Menu
                            visible={menuVisible}
                            onDismiss={closeMenu}
                            anchor={
                                <TouchableOpacity onPress={openMenu}>
                                    <Icon name="more-vertical" size={24} color={theme.colors.textPrimary} />
                                </TouchableOpacity>
                            }
                        >
                            <MenuItem onPress={() => { router.push('/you/lists'); closeMenu(); }} title={t('navigation.lists', 'Lists')} leadingIcon="list" />
                            <MenuItem onPress={() => { router.push('/you/bookmarks'); closeMenu(); }} title={t('navigation.bookmarks', 'Bookmarks')} leadingIcon="bookmark" />
                            <MenuItem onPress={() => { router.push('/liked'); closeMenu(); }} title={t('navigation.liked', 'Liked')} leadingIcon="heart" />
                            <MenuItem onPress={() => { router.push('/settings'); closeMenu(); }} title={t('navigation.settings', 'Settings')} leadingIcon="settings" />
                            <MenuItem onPress={handleMarkAllRead} title={t('feed.markAllAsRead', 'Mark all as read')} leadingIcon="checkmark-circle" />
                        </Menu>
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
}

