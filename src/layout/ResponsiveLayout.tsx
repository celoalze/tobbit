import React from 'react';
import { View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { Slot, usePathname, useRouter } from 'expo-router';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';

import { useAppTheme } from '@/core/hooks/useAppTheme';
import { useLayoutMode } from '@/core/hooks/useLayoutMode';
import { useLayout, type SectionType } from '@/core/contexts/LayoutContext';
import { Navbar } from '@/layout/navbar/Navbar';
import { Pane, SectionPane, PagePane, DetailPane } from '@/layout/panes';
import { classifyRoute, isDetailRoute } from '@/core/utils';
import { paneWidths } from '@/design/tokens/layout';
import { useMessagesSync } from '@/features/messages/hooks/useMessagesSync';

interface ResponsiveLayoutProps {
  children?: React.ReactNode;
}

/**
 * DesktopLayoutWithSlot - Multi-column content layout for tablet/desktop/wide
 * 
 * Layout modes:
 * - Tablet (768–1023):  [Navbar 68px] | [Section 320px] | [Page flex]
 * - Desktop (1024–1439): [Navbar 68px] | [Section 380px] | [Page flex]
 * - Wide (≥1440):       [Navbar 68px] | [Section 380px] | [Page flex] | [Detail 380px]
 * 
 * Route classification (via classifyRoute):
 * - 'inbox' routes:   Slot in Column 1, placeholder in Column 2
 * - 'section' routes: Slot in Column 1, placeholder in Column 2
 * - 'detail' routes:  Feed/section in Column 1, Slot in Column 2, contextual info in Column 3
 */
const DesktopLayoutWithSlot = React.memo(() => {
  const { theme } = useAppTheme();
  const pathname = usePathname();
  const layoutMode = useLayoutMode();
  const { detailContent, canShowDetailPanel, showDetailsPanel, screenWidth } = useLayout();

  // Determine section pane width based on layout mode (dynamic for desktop/wide)
  const sectionWidth = layoutMode === 'tablet'
    ? paneWidths.sectionCompact
    : Math.min(500, Math.max(350, screenWidth * 0.28));

  // Classify route for column assignment
  const routeClass = React.useMemo(() => classifyRoute(pathname), [pathname]);
  const isPageRoute = routeClass === 'detail';

  // Show detail panel only in wide mode when there's content and showDetailsPanel is true
  const showDetailPane = canShowDetailPanel && detailContent !== null && showDetailsPanel;

  return (
    <View style={[styles.desktopContainer, { backgroundColor: theme.colors.background }]}>
      {/* Fixed Navbar */}
      <Pane type="navbar" showBorder={true}>
        <Navbar variant="sidebar-slim" />
      </Pane>

      {/* Column 1: Section Pane (Always manual, persistent sidebar) */}
      <SectionPane
        width={sectionWidth}
        showFeed={isPageRoute}
        renderSlot={false}
      />

      {/* Column 2: Page (Main Content - always renders Slot) */}
      <PagePane
        showPlaceholder={!isPageRoute}
        showBorder={showDetailPane}
      >
        <Slot />
      </PagePane>

      {/* Column 3: Detail Panel — contextual info (wide mode only) */}
      {showDetailPane && (
        <DetailPane>
          {detailContent}
        </DetailPane>
      )}
    </View>
  );
});

DesktopLayoutWithSlot.displayName = 'DesktopLayoutWithSlot';

/**
 * MobileLayoutWithSlot - Stack-based navigation with bottom tabs and horizontal swipe gestures
 */
const MobileLayoutWithSlot = React.memo(() => {
  const { theme } = useAppTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { setActiveSection, sectionHistory } = useLayout();
  const { width } = useWindowDimensions();
  const normalizedPathname = React.useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);

  const tabPaths = React.useMemo(() => ['/inbox', '/search', '/messages', '/notifications', '/more', '/you', '/profile', '/@'], []);
  const isTabsRoute = React.useMemo(() => {
    return normalizedPathname === '/' ||
      (tabPaths.some((p) => normalizedPathname === p || normalizedPathname.startsWith(`${p}/`)) &&
        !normalizedPathname.startsWith('/post') &&
        !normalizedPathname.startsWith('/settings') &&
        (!isDetailRoute(normalizedPathname) || normalizedPathname.startsWith('/@') || normalizedPathname.startsWith('/profile')));
  }, [normalizedPathname, tabPaths]);

  const TABS = React.useMemo(() => ['/inbox', '/search', '/messages', '/notifications', '/you'], []);
  const currentTabPath = normalizedPathname === '/' ? '/inbox' : normalizedPathname;
  const currentTabIndex = TABS.indexOf(currentTabPath);
  const enableSwipe = isTabsRoute && currentTabIndex !== -1;

  // Reanimated shared value for translation offset
  const translateX = useSharedValue(0);

  // Track previous tab index
  const prevIndexRef = React.useRef(currentTabIndex);

  const shouldAnimate = currentTabIndex !== -1 && prevIndexRef.current !== -1 && currentTabIndex !== prevIndexRef.current;

  // Synchronously position offscreen during render to prevent visual flashing
  if (shouldAnimate) {
    const isMovingLeft = currentTabIndex > prevIndexRef.current;
    translateX.value = isMovingLeft ? width : -width;
  }

  // Trigger smooth transition to center
  React.useEffect(() => {
    if (shouldAnimate) {
      translateX.value = withTiming(0, { duration: 200 });
    }
    prevIndexRef.current = currentTabIndex;
  }, [currentTabIndex, width, shouldAnimate]);

  const goToTab = React.useCallback((index: number) => {
    if (index < 0 || index >= TABS.length) return;
    const tabRoutes: { [key: number]: { key: SectionType, route: string } } = {
      0: { key: 'inbox', route: '/inbox' },
      1: { key: 'search', route: '/search' },
      2: { key: 'messages', route: '/messages' },
      3: { key: 'notifications', route: '/notifications' },
      4: { key: 'you', route: '/you' },
    };

    const target = tabRoutes[index];
    if (target) {
      const lastPath = sectionHistory?.[target.key];
      if (lastPath) {
        router.replace(lastPath as any);
      } else {
        router.replace(target.route as any);
      }
      setActiveSection(target.key);
    }
  }, [sectionHistory, setActiveSection, router, TABS]);

  const swipeGesture = React.useMemo(() => {
    return Gesture.Pan()
      .activeOffsetX([-60, 60])
      .failOffsetY([-40, 40])
      .runOnJS(true)
      .enabled(enableSwipe)
      .onEnd((event) => {
        const isHorizontal = Math.abs(event.translationX) > Math.abs(event.translationY) * 1.5;
        if (!isHorizontal) return;

        if (event.translationX < -60) {
          // swipe left -> next tab
          goToTab(currentTabIndex + 1);
        } else if (event.translationX > 60) {
          // swipe right -> prev tab
          goToTab(currentTabIndex - 1);
        }
      });
  }, [enableSwipe, currentTabIndex, goToTab]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const slotContent = (
    <View style={{ flex: 1 }}>
      <Slot />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {enableSwipe ? (
        <GestureDetector gesture={swipeGesture}>
          <Animated.View style={[{ flex: 1 }, animatedStyle]}>
            {slotContent}
          </Animated.View>
        </GestureDetector>
      ) : (
        slotContent
      )}
      {isTabsRoute && <Navbar variant="bottom" />}
    </View>
  );
});

MobileLayoutWithSlot.displayName = 'MobileLayoutWithSlot';

/**
 * MessagesSyncManager - Isolated manager to run polling
 * Prevents re-rendering ResponsiveLayout on every pathname update
 */
const MessagesSyncManager = React.memo(() => {
  useMessagesSync();
  return null;
});

MessagesSyncManager.displayName = 'MessagesSyncManager';

/**
 * ResponsiveLayout - Main layout orchestrator
 * 
 * Wide (≥1440): 3-column content layout (Section + Page + Detail)
 * Desktop (1024–1439): 2-column content layout (Section + Page)
 * Tablet (768–1023): 2-column with compact section (SectionCompact + Page)
 * Mobile (<768): Stack navigation with bottom tabs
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

  return (
    <>
      <MessagesSyncManager />
      {layoutMode === 'mobile' ? <MobileLayoutWithSlot /> : <DesktopLayoutWithSlot />}
    </>
  );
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

