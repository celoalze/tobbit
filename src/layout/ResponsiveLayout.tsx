import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Slot, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { useAppTheme } from '@/core/hooks/useAppTheme';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { Navbar } from '@/layout/navbar/Navbar';
import { Pane, SectionPane, PagePane } from '@/layout/panes';

interface ResponsiveLayoutProps {
  children?: React.ReactNode;
}

/**
 * Routes that render their content in Column 1 (Section Pane) on desktop.
 * For these routes, the Slot goes to Column 1 and Column 2 shows placeholder.
 * 
 * To add a new section, just add the route here!
 */
const SECTION_PANE_ROUTES = [
  '/search', '/(tabs)/search', '/(main)/(tabs)/search',
  '/notifications', '/(tabs)/notifications', '/(main)/(tabs)/notifications',
  '/bookmarks', '/(tabs)/bookmarks', '/(main)/(tabs)/bookmarks',
  '/more/bookmarks', '/(tabs)/more/bookmarks', '/(main)/(tabs)/more/bookmarks',
  '/you/bookmarks', '/(tabs)/you/bookmarks', '/(main)/(tabs)/you/bookmarks',
  '/lists', '/(main)/lists',
  '/more/lists', '/(tabs)/more/lists', '/(main)/(tabs)/more/lists',
  '/you/lists', '/(tabs)/you/lists', '/(main)/(tabs)/you/lists',
  '/more', '/(tabs)/more', '/(main)/(tabs)/more',
  '/you', '/(tabs)/you', '/(main)/(tabs)/you',
  '/settings', '/(tabs)/settings', '/(main)/(tabs)/settings',
];

/**
 * Routes where Column 1 should show feed while Slot renders in Column 2.
 * These are "page" routes that open alongside the feed.
 */
const PAGE_ROUTES = [
  '/profile', '/(tabs)/profile', '/(main)/profile', '/(main)/(tabs)/profile',
  '/@',
  '/post', '/(tabs)/post', '/(main)/post', '/(main)/(tabs)/post',
  '/starter-pack', '/(main)/starter-pack',
];

/**
 * DesktopLayoutWithSlot - 2-column content layout for tablet/desktop
 * 
 * Structure:
 * [Navbar fixed] | [Section ~380px] | [Page/Content flex]
 * 
 * - Inbox routes: Inbox in Column 1, placeholder in Column 2
 * - Section routes (search, notifications): Slot in Column 1, placeholder in Column 2
 * - Page routes (profile, post): Feed in Column 1, Slot in Column 2
 */
const DesktopLayoutWithSlot = () => {
  const { theme } = useAppTheme();
  const pathname = usePathname();
  const layoutMode = useLayoutMode();

  // On tablet mode, we don't show the section pane
  const showSectionPane = layoutMode === 'desktop';

  // Check route type
  const isSectionRoute = SECTION_PANE_ROUTES.some(route =>
    pathname === route || pathname.startsWith(`${route}/`)
  );

  const isPageRoute = PAGE_ROUTES.some(route => pathname.startsWith(route))
    || pathname.startsWith('/@');

  const isInboxRoute = pathname === '/' ||
    pathname === '/inbox' ||
    pathname === '/(tabs)' ||
    pathname === '/(tabs)/inbox' ||
    pathname === '/(main)/(tabs)' ||
    pathname === '/(main)/(tabs)/inbox';

  // Determine where Slot should render
  // Section routes: Slot in Column 1
  // Page routes: Slot in Column 2 (feed stays in Column 1)
  // Inbox routes: Slot in Column 1 (shows inbox screen)
  const slotInColumn1 = (isSectionRoute || isInboxRoute) && showSectionPane;
  const slotInColumn2 = isPageRoute || !showSectionPane;

  return (
    <View style={[styles.desktopContainer, { backgroundColor: theme.colors.background }]}>
      {/* Fixed Navbar */}
      <Pane type="navbar" showBorder={true}>
        <Navbar variant="sidebar-slim" />
      </Pane>

      {/* Column 1: Section Pane - Desktop only */}
      {/* CRITICAL: renderSlot MUST be passed when children contain <Slot />
          Without it, SectionPane ignores children and renders manual section,
          breaking navigation from / and /inbox routes. See: LayoutContext.SECTION_ROUTES */}
      {showSectionPane && (
        <SectionPane
          width={500}
          showFeed={isPageRoute}
          renderSlot={slotInColumn1 && !isPageRoute}
        >
          {slotInColumn1 && !isPageRoute && <Slot />}
        </SectionPane>
      )}

      {/* Column 2: Page (Main Content) */}
      <PagePane showPlaceholder={slotInColumn1 && !isPageRoute}>
        {slotInColumn2 && <Slot />}
      </PagePane>
    </View>
  );
};

DesktopLayoutWithSlot.displayName = 'DesktopLayoutWithSlot';

/**
 * MobileLayoutWithSlot - Stack-based navigation with bottom tabs
 */
const MobileLayoutWithSlot = () => {
  const { theme } = useAppTheme();
  const pathname = usePathname();
  const normalizedPathname = React.useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);

  const tabPaths = ['/inbox', '/search', '/create', '/notifications', '/more', '/you', '/profile', '/@'];
  const isTabsRoute = normalizedPathname === '/' ||
    (tabPaths.some((p) => normalizedPathname === p || normalizedPathname.startsWith(`${p}/`)) &&
      !normalizedPathname.startsWith('/post') &&
      !normalizedPathname.startsWith('/settings'));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      {isTabsRoute && <Navbar variant="bottom" />}
    </View>
  );
};

MobileLayoutWithSlot.displayName = 'MobileLayoutWithSlot';

/**
 * ResponsiveLayout - Main layout orchestrator
 * 
 * Desktop/Tablet: 2-column content layout (Section + Page)
 * Mobile: Stack navigation with bottom tabs
 */
export const ResponsiveLayout = ({ children }: ResponsiveLayoutProps) => {
  const { theme, isThemeReady } = useAppTheme();
  const pathname = usePathname();
  const layoutMode = useLayoutMode();

  React.useEffect(() => {
    if (isThemeReady && theme && theme.colors && SplashScreen?.hideAsync) {
      SplashScreen.hideAsync();
    }
  }, [isThemeReady, theme]);

  if (!isThemeReady || !theme || !theme.colors) {
    return null;
  }

  const isAuthRoute = pathname === '/login' || pathname.startsWith('/(auth)');
  if (isAuthRoute) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {children || <Slot />}
      </View>
    );
  }

  if (layoutMode === 'mobile') {
    return <MobileLayoutWithSlot />;
  }

  return <DesktopLayoutWithSlot />;
};

ResponsiveLayout.displayName = 'ResponsiveLayout';

const styles = StyleSheet.create({
  desktopContainer: {
    flex: 1,
    flexDirection: 'row',
    height: '100%',
  },
});

export default ResponsiveLayout;
