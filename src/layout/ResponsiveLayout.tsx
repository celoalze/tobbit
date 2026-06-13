import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Slot, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { useAppTheme } from '@/core/hooks/useAppTheme';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { Navbar } from '@/layout/navbar/Navbar';
import { Pane, SectionPane, PagePane } from '@/layout/panes';
import { isDetailRoute } from '@/core/utils';
import { useMessagesSync } from '@/features/messages/hooks/useMessagesSync';

interface ResponsiveLayoutProps {
  children?: React.ReactNode;
}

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

  // Check route type dynamically
  const isPageRoute = React.useMemo(() => isDetailRoute(pathname), [pathname]);

  const isInboxRoute = React.useMemo(() => pathname === '/' ||
    pathname === '/inbox' ||
    pathname === '/(tabs)' ||
    pathname === '/(tabs)/inbox' ||
    pathname === '/(main)/(tabs)' ||
    pathname === '/(main)/(tabs)/inbox', [pathname]);

  const isSectionRoute = React.useMemo(() => !isPageRoute && !isInboxRoute, [isPageRoute, isInboxRoute]);

  // Determine where Slot should render
  // Section routes: Slot in Column 1
  // Page routes: Slot in Column 2 (feed stays in Column 1)
  // Inbox routes: Slot in Column 1 (shows inbox screen)
  const slotInColumn1 = React.useMemo(() => (isSectionRoute || isInboxRoute) && showSectionPane, [isSectionRoute, isInboxRoute, showSectionPane]);
  const slotInColumn2 = React.useMemo(() => isPageRoute || !showSectionPane, [isPageRoute, showSectionPane]);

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

  const tabPaths = React.useMemo(() => ['/inbox', '/search', '/messages', '/notifications', '/more', '/you', '/profile', '/@'], []);
  const isTabsRoute = React.useMemo(() => {
    return normalizedPathname === '/' ||
      (tabPaths.some((p) => normalizedPathname === p || normalizedPathname.startsWith(`${p}/`)) &&
        !normalizedPathname.startsWith('/post') &&
        !normalizedPathname.startsWith('/settings') &&
        (!isDetailRoute(normalizedPathname) || normalizedPathname.startsWith('/@') || normalizedPathname.startsWith('/profile')));
  }, [normalizedPathname, tabPaths]);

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

  // Run the central messages polling sync mechanism
  useMessagesSync();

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
