import React, { useMemo } from 'react';
import { View, Platform, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/core/hooks/useAppTheme';
import { useComposer } from '@/core/contexts/ComposerContext';
import { useSession } from '@/core/state/session';
import { useLayout, type SectionType } from '@/core/contexts/LayoutContext';
import { normalizeFeed } from '@/core/utils/feedLayout';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';
import { upsertProfileCache } from '@/core/state/profileCache';
import { useUnreadCountsQuery } from '@/features/messages/hooks/useConversations';
import { isDetailRoute } from '@/core/utils';

import { AppText } from '@/design/components/typography/AppText';
import { Row } from '@/design/components/lists';
import { Stack } from '@/design/components/lists';
import { TouchableRipple } from '@/design/components/buttons';

import { spacing } from '@/design/tokens/spacing';
import { breakpoints } from '@/design/tokens/layout';
import { Icons as NavbarIcons, AppLogoIcon } from '@/design/tokens/iconography';

type NavKey = SectionType | 'create';

interface NavItem {
    key: NavKey;
    filledIcon: keyof typeof NavbarIcons;
    outlineIcon: keyof typeof NavbarIcons;
    label: string;
    route?: string;
    isAction?: boolean; // For 'Create'
}

type Variant = 'sidebar' | 'bottom' | 'sidebar-slim';

interface AppNavigationProps {
    variant?: Variant;
}

const ICON_SIZE = 'xl';
const NAV_ICON_SIZE = 24;

const ICON_CONTAINER_WIDTH = 48;

const NavButton = ({ item, isActive, onPress, onPrefetch, variant, hasBadge }: { item: NavItem, isActive: boolean, onPress: () => void, onPrefetch?: (key: string) => void, variant: Variant, hasBadge?: boolean }) => {
    const { theme } = useAppTheme();

    const iconName = isActive ? item.filledIcon : item.outlineIcon;
    const activeColor = theme.colors.primary;
    const inactiveColor = theme.colors.textPrimary;

    // Get the specific icon component
    const IconComponent = NavbarIcons[iconName] || NavbarIcons['asterisk']; // Fallback safely

    if (variant === 'bottom') {
        return (
            <TouchableRipple
                onPress={onPress}
                onPressIn={() => onPrefetch?.(item.key)}
                onHoverIn={() => onPrefetch?.(item.key)}
                style={styles.mobileTab}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
            >
                <View style={styles.mobileTabContent}>
                    <View style={{ position: 'relative' }}>
                        <IconComponent
                            size={NAV_ICON_SIZE} // Slightly smaller for mobile bottom bar
                            color={isActive ? activeColor : inactiveColor}
                        />
                        {hasBadge && (
                            <View
                                style={{
                                    position: 'absolute',
                                    top: -2,
                                    right: -2,
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: theme.colors.primary,
                                    borderWidth: 1.5,
                                    borderColor: theme.colors.background,
                                }}
                            />
                        )}
                    </View>
                </View>
            </TouchableRipple>
        );
    }

    // Sidebar Button
    return (
        <TouchableRipple
            onPress={onPress}
            onPressIn={() => onPrefetch?.(item.key)}
            onHoverIn={() => onPrefetch?.(item.key)}
            style={[
                styles.sidebarButton,
            ]}
        >
            <Row align="center" style={{ justifyContent: 'center' }}>
                <View style={{ width: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ position: 'relative' }}>
                        <IconComponent
                            size={NAV_ICON_SIZE}
                            color={isActive ? activeColor : inactiveColor}
                        />
                        {hasBadge && (
                            <View
                                style={{
                                    position: 'absolute',
                                    top: -2,
                                    right: -2,
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: theme.colors.primary,
                                    borderWidth: 1.5,
                                    borderColor: theme.colors.background,
                                }}
                            />
                        )}
                    </View>
                </View>
                {!variant.includes('slim') && (
                    <AppText
                        variant="lg"
                        color={isActive ? activeColor : inactiveColor}
                        style={{ fontWeight: isActive ? '700' : '400', marginLeft: spacing.sm }}
                    >
                        {item.label}
                    </AppText>
                )}
            </Row>
        </TouchableRipple>
    );
};

export const Navbar = React.memo(({ variant: propVariant }: AppNavigationProps) => {
    const { theme } = useAppTheme();
    const { t } = useTranslation();
    const { session, agent, api } = useSession();
    const { openComposer } = useComposer();
    const router = useRouter();
    const pathname = usePathname();
    const normalizedPathname = useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { setActiveSection, activeSection, sectionHistory } = useLayout();
    const queryClient = useQueryClient();

    const { data: unreadCounts } = useUnreadCountsQuery();
    const unreadCount = (unreadCounts?.unreadAcceptedConvos ?? 0) + (unreadCounts?.unreadRequestConvos ?? 0);
    const hasUnreadMessages = unreadCount > 0;

    const isDesktop = Platform.OS === 'web' && width >= breakpoints.tablet;

    // Determine variant if not provided
    const variant = propVariant || (isDesktop ? 'sidebar' : 'bottom');

    // Prefetch Logic
    const handlePrefetch = (key: string) => {
        if (key === 'notifications') {
            queryClient.prefetchInfiniteQuery({
                queryKey: ['notifications'],
                queryFn: async ({ pageParam }) => {
                    if (!agent) throw new Error("No agent");
                    const res = await agent.listNotifications({
                        limit: 25,
                        cursor: pageParam as string | undefined,
                    });
                    if (!res.success) throw new Error("Failed to fetch notifications");
                    return res.data;
                },
                initialPageParam: undefined as string | undefined,
                staleTime: 1000 * 60 * 5,
            });
        }

        if (key === 'inbox') {
            if (!agent?.session) return;
            queryClient.prefetchInfiniteQuery({
                queryKey: ['feed', 'timeline', undefined, undefined, undefined, undefined, agent?.session?.did, undefined],
                queryFn: async ({ pageParam }) => {
                    const res = await agent.getTimeline({
                        limit: pageParam ? 15 : 20,
                        cursor: pageParam as string | undefined,
                    });
                    if (!res.success) throw new Error('Failed to fetch timeline');
                    return { feed: normalizeFeed(filterFeedItemsForApp(res.data.feed)), cursor: res.data.cursor };
                },
                initialPageParam: undefined as string | undefined,
                staleTime: 1000 * 60,
            });
        }

        if (key === 'search') {
            if (!api) return;
            queryClient.prefetchQuery({
                queryKey: ['trending-topics', 10],
                queryFn: async () => {
                    const response = await api.app.bsky.unspecced.getTrends({ limit: 10 });
                    const topics = (response.data.trends ?? []).map(trend => ({
                        topic: trend.topic,
                        displayName: trend.displayName,
                        link: trend.link,
                        postCount: trend.postCount,
                        category: trend.category,
                        status: trend.status,
                        startedAt: trend.startedAt,
                        actors: trend.actors,
                    }));
                    return { topics, suggested: [] };
                },
                staleTime: 1000 * 60 * 5,
            });

            if (session) {
                queryClient.prefetchQuery({
                    queryKey: ['suggested-follows', 5, true],
                    queryFn: async () => {
                        let candidates: any[] = [];
                        try {
                            const res = await agent.app.bsky.graph.getSuggestedFollowsByActor({
                                actor: session.did,
                            });
                            candidates = res.data.suggestions;
                        } catch {
                            const res = await agent.app.bsky.actor.getSuggestions({
                                limit: 30,
                            });
                            candidates = res.data.actors;
                        }

                        const filtered = candidates.filter(profile =>
                            profile.did !== session.did &&
                            !profile.viewer?.following
                        ).slice(0, 5);

                        if (filtered.length === 0) return [];

                        try {
                            const dids = filtered.map(p => p.did);
                            const { data: { profiles } } = await agent.app.bsky.actor.getProfiles({ actors: dids });
                            return profiles;
                        } catch {
                            return filtered;
                        }
                    },
                    staleTime: 1000 * 60 * 5,
                });
            }
        }

        if (key === 'you') {
            if (!session?.handle || !api) return;
            queryClient.prefetchQuery({
                queryKey: ['profile', session.handle],
                queryFn: async () => {
                    const { data } = await api.getProfile({ actor: session.handle });
                    upsertProfileCache(data);
                    return data;
                },
                staleTime: 1000 * 60,
            });

            if (session.did && agent?.session) {
                queryClient.prefetchInfiniteQuery({
                    queryKey: ['feed', 'author', session.did, undefined, undefined, undefined, agent?.session?.did, 'all'],
                    queryFn: async ({ pageParam }) => {
                        const res = await api.getAuthorFeed({
                            actor: session.did,
                            limit: 50,
                            cursor: pageParam as string | undefined,
                            filter: 'posts_no_replies',
                        });
                        if (!res.success) throw new Error('Failed to fetch author feed');
                        return { feed: normalizeFeed(filterFeedItemsForApp(res.data.feed)), cursor: res.data.cursor };
                    },
                    initialPageParam: undefined as string | undefined,
                    staleTime: 1000 * 60,
                });
            }
        }
    };



    const fullMenu: NavItem[] = [
        { key: 'inbox', filledIcon: 'mail-inbox-filled', outlineIcon: 'mail-inbox', label: t('navigation.inbox'), route: '/inbox' },
        { key: 'search', filledIcon: 'search-filled', outlineIcon: 'search', label: t('navigation.search'), route: '/search' },
        { key: 'messages', filledIcon: 'send-filled', outlineIcon: 'send', label: t('navigation.messages'), route: '/messages' },
        { key: 'notifications', filledIcon: 'alert-filled', outlineIcon: 'alert', label: t('navigation.notifications'), route: '/notifications' },
        { key: 'you', filledIcon: 'account-filled', outlineIcon: 'account', label: t('navigation.profile'), route: '/you' },
    ];

    const menuItems = useMemo(() => {
        // Both mobile and desktop use the same menu items now
        return fullMenu;
    }, [fullMenu]);

    const handlePress = (item: NavItem) => {
        if (item.key === 'create') {
            openComposer();
            return;
        }

        // Desktop Detail View Logic:
        // If we represent a section (search, feed, etc) and we are currently viewing a detail page (profile/post/convo)
        // on desktop, we want to JUST switch the active section in Column 1, keeping the detail in Column 2.
        const isDesktopDetail = isDesktop && isDetailRoute(normalizedPathname);

        // Only intercept if we are SWITCHING sections.
        // If clicking the ALREADY ACTIVE section (e.g. clicking Home while on Home),
        // we want to fall through to navigation (router.push) to allow "Reset to Root" / "Close Detail" behavior.
        if (isDesktopDetail && item.key !== 'settings' && item.key !== activeSection && item.route) {
            // Global detail routes (profile, posts) can be kept open when switching sections.
            // Exclusive detail routes (messages, settings, lists) should be closed (so we navigate).
            const isGlobalDetail = 
                normalizedPathname.startsWith('/@') || 
                normalizedPathname.startsWith('/profile') || 
                normalizedPathname.startsWith('/post');

            if (!isGlobalDetail) {
                // Section-exclusive detail. Do not intercept; let navigation handle it (router.replace).
            } else {
                setActiveSection(item.key);
                return;
            }
        }

        if (item.route) {
            // Navigation with History Persistence

            // 1. If we are switching to a DIFFERENT section:
            // Check if we have a history for that section. If so, restore it.
            // Exception: 'you' key might not have history if treated as a pure route, 
            // but if we are treating 'you' as a section now, it will have history.
            if (activeSection !== item.key) {
                const lastPath = sectionHistory?.[item.key];
                if (lastPath) {
                    router.replace(lastPath as any);
                    setActiveSection(item.key); // Ensure context updates immediately
                    return;
                }
            }

            // 2. Default / Reset behavior:
            // If we are clicking the active section (reset) OR if no history exists,
            // navigate to the root route of the item.
            setActiveSection(item.key); // Ensure context updates (important for 'you' acting as section)
            router.replace(item.route as any);
        }
    };

    const isActive = (item: NavItem) => {
        // Special Handling for Single Highlight Logic

        // 1. Is this the Inbox (Home) icon?
        // Inbox is active IF activeSection is 'inbox' AND we are NOT on a persistent persistent Detail route that has its own tab (You).
        // If we are on You, we want You to be blue, Inbox to be gray (even though Inbox is technically the sidebar).
        if (item.key === 'inbox') {
            return activeSection === 'inbox' && !normalizedPathname.startsWith('/@') && !normalizedPathname.startsWith('/profile');
        }

        // 2. Is this the active Sidebar Section? (Lists, Search, Bookmarks, Notifications)
        // These override everything else. If I am in Lists, Lists is Blue.
        if (activeSection === item.key) {
            return true;
        }

        // 3. Fallback for Route-based items (Profile)
        // Only active if the URL matches AND we are in the default 'inbox' sidebar context.
        // If I am in 'lists' sidebar, I don't want Profile to be blue (Lists should be blue).
        if (!item.route) return false;

        const isRouteMatch = normalizedPathname === item.route || normalizedPathname.startsWith(`${item.route}/`);
        const isAtProfileRoute = item.key === 'you' && (normalizedPathname.startsWith('/@') || normalizedPathname.startsWith('/profile'));

        if (isRouteMatch || isAtProfileRoute) {
            if (activeSection === 'inbox') return true;
            // If activeSection is something else (e.g. lists), we return false to let Lists be the only active item.
            return false;
        }

        return false;
    };

    if (variant === 'bottom') {
        return (
            <View style={[styles.mobileContainer, {
                backgroundColor: theme.colors.background,
                paddingBottom: insets.bottom,
                height: 60 + insets.bottom
            }]}>
                {menuItems.map(item => (
                    <NavButton
                        key={item.key}
                        item={item}
                        isActive={item.key === 'create' ? false : isActive(item)}
                        onPress={() => handlePress(item)}
                        onPrefetch={handlePrefetch}
                        variant="bottom"
                        hasBadge={item.key === 'messages' && hasUnreadMessages}
                    />
                ))}
            </View>
        );
    }

    // Sidebar
    const isSlim = variant === 'sidebar-slim';

    return (
        <View style={[styles.sidebarContainer, isSlim && { alignItems: 'center', paddingHorizontal: 0 }]}>
            {/* App Icon / Logo placeholder */}
            <View style={{ paddingTop: 12, paddingBottom: 12 }}>
                <TouchableRipple
                    accessibilityRole="button"
                    onPress={() => router.push('/inbox')}
                    style={[styles.sidebarButton, { alignSelf: isSlim ? 'center' : 'flex-start' }]}
                >
                    <Row align="center">
                        <View style={{ width: 40, alignItems: 'center', justifyContent: 'center' }}>
                            <AppLogoIcon size={NAV_ICON_SIZE} color={theme.colors.primary} />
                        </View>
                    </Row>
                </TouchableRipple>
            </View>

            {/* Menu Items - Centered Vertically */}
            <View style={{ flex: 1, justifyContent: 'center', width: '100%' }}>
                {menuItems.map(item => (
                    <NavButton
                        key={item.key}
                        item={item}
                        isActive={isActive(item)}
                        onPress={() => handlePress(item)}
                        onPrefetch={handlePrefetch}
                        variant={variant}
                        hasBadge={item.key === 'messages' && hasUnreadMessages}
                    />
                ))}
            </View>

            <View style={{ paddingBottom: 12, width: '100%', alignItems: 'center' }}>


                {/* Settings Button */}
                {(() => {
                    const SettingsIcon = NavbarIcons['settings'];
                    return (
                        <TouchableRipple
                            accessibilityRole="button"
                            onPress={() => router.push('/settings' as any)}
                            style={[styles.sidebarButton, { marginTop: spacing.xs }]}
                        >
                            <Row align="center">
                                <View style={{ width: 40, alignItems: 'center', justifyContent: 'center' }}>
                                    <SettingsIcon size={NAV_ICON_SIZE} color={theme.colors.textPrimary} />
                                </View>
                                {!isSlim && <AppText variant="lg" color={theme.colors.textPrimary} style={{ marginLeft: spacing.sm }}>{t('navigation.settings')}</AppText>}
                            </Row>
                        </TouchableRipple>
                    );
                })()}
            </View>
        </View>
    );
});

const styles = {
    sidebarContainer: {
        flex: 1,
        height: '100%',
        paddingHorizontal: 12,
        // paddingTop removed as it's handled by Logo padding
    } as const,
    sidebarButton: {
        paddingVertical: 8,
        borderRadius: 24,
        paddingHorizontal: 8,
        marginVertical: 2,
    } as const,
    mobileContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    } as const,
    mobileTab: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        borderRadius: 30, // Ripple effect radius
    } as const,
    mobileTabContent: {
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        width: '100%',
    } as const
};

