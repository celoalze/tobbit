import type { Href } from "expo-router";
type RouterLike = {
  back(): void;
  replace(href: Href): void;
  canGoBack(): boolean;
};
import { Platform } from "react-native";

/**
 * Automatically resolves the logical parent path of any route.
 */
export function getLogicalParent(path: string): string {
  const normalized = path.replace(/\/\([^/]+\)/g, '');
  
  if (normalized === '/' || normalized === '/inbox') {
    return '/inbox';
  }

  // 1. Post routes: parent is the profile page
  // E.g., /@handle/post/rkey -> /@handle
  // E.g., /profile/did:plc:xyz/post/rkey -> /profile/did:plc:xyz
  const postPattern = /^(\/(?:@|profile\/)[^/]+)\/post\/[^/]+$/;
  const postMatch = normalized.match(postPattern);
  if (postMatch) {
    return postMatch[1];
  }

  // 2. Profile sub-routes: parent is the profile page
  // E.g., /profile/did:plc:xyz/followers -> /profile/did:plc:xyz
  // E.g., /@handle/followers -> /@handle
  const profileSubPattern = /^(\/(?:@|profile\/)[^/]+)\/(?:followers|following|lists)$/;
  const profileSubMatch = normalized.match(profileSubPattern);
  if (profileSubMatch) {
    return profileSubMatch[1];
  }

  // 3. Profile routes: parent is /inbox
  if (normalized.startsWith('/@') || normalized.startsWith('/profile/')) {
    return '/inbox';
  }

  // 4. Lists sub-routes: parent is lists list
  // E.g., /lists/create -> /lists
  // E.g., /lists/123 -> /lists
  if (normalized.startsWith('/lists/')) {
    return '/lists';
  }
  if (normalized.startsWith('/you/lists/') || normalized.startsWith('/more/lists/')) {
    return normalized.startsWith('/you/') ? '/you/lists' : '/more/lists';
  }

  // 5. Settings sub-routes: parent is /settings
  if (normalized.startsWith('/settings/') && normalized !== '/settings') {
    return '/settings';
  }

  // 6. Default fallback: strip last segment if depth > 1
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length > 1) {
    segments.pop();
    return '/' + segments.join('/');
  }

  return '/inbox';
}

/**
 * Determines if a route is a Detail Route (should display in Column 3 on desktop, hiding the bottom bar on mobile).
 */
export function isDetailRoute(path: string): boolean {
  const normalized = path.replace(/\/\([^/]+\)/g, '');
  
  if (normalized === '/' || normalized === '/inbox') return false;
  
  // Profiles and posts are always detail routes
  if (normalized.startsWith('/@') || 
      normalized.startsWith('/profile') || 
      normalized.startsWith('/post')) {
    return true;
  }

  // Section routes (even if sub-paths)
  const sectionSuffixes = ['/bookmarks', '/lists', '/search', '/notifications', '/more', '/you', '/settings'];
  
  const isSection = sectionSuffixes.some(suffix => {
    if (normalized === suffix) return true;
    if (normalized.endsWith(suffix) && (normalized.startsWith('/you/') || normalized.startsWith('/more/'))) {
      return true;
    }
    return false;
  });

  if (isSection) return false;

  // Any other sub-path is a Detail Route
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length > 1) {
    return true;
  }

  return false;
}

/**
 * Route classification type for layout column assignment.
 * - 'inbox': Root/home routes → Slot in Column 1
 * - 'section': Section-level routes (search, notifications, etc.) → Slot in Column 1
 * - 'detail': Detail/page routes (profiles, posts) → Slot in Column 2
 */
export type RouteClassification = 'inbox' | 'section' | 'detail';

/** Routes that are classified as 'section' (top-level navigation sections). */
const SECTION_ROUTES = [
    '/search',
    '/notifications',
    '/bookmarks',
    '/lists',
    '/settings',
    '/you',
    '/more',
    '/messages',
    '/liked',
] as const;

/**
 * Classifies a route path for layout column assignment.
 * Used by ResponsiveLayout to determine where the Slot renders.
 *
 * @param path - The current pathname (may include Expo Router group segments)
 * @returns 'inbox' for root/home, 'section' for section routes, 'detail' for everything else
 */
export function classifyRoute(path: string): RouteClassification {
    const normalized = path.replace(/\/\([^/]+\)/g, '');

    // Root and inbox routes
    if (normalized === '/' || normalized === '/inbox') {
        return 'inbox';
    }

    // Check if it's a section route (exact match only)
    // Sub-paths like /messages/convoId or /settings/appearance are detail routes
    const isSection = SECTION_ROUTES.some(section => normalized === section);

    if (isSection) {
        return 'section';
    }

    // Everything else is a detail route (profiles, posts, sub-routes)
    return 'detail';
}

/**
 * Safely navigates back. If there is no previous entry in the history stack,
 * it will redirect the user to a logical parent route (dynamic fallback).
 *
 * @param router Expo Router instance returned by `useRouter()`.
 * @param fallback Route to fallback when there is no history entry. Or current path to extract parent.
 * @param currentPath Explicit pathname of the current route to resolve parent.
 */
export function safeGoBack(router: RouterLike, fallback?: string, currentPath?: string) {
  const isDetail = currentPath ? isDetailRoute(currentPath) : false;

  try {
    if (typeof router?.canGoBack === "function" && router.canGoBack()) {
      if (!isDetail) {
        router.back();
        return;
      }
    }
  } catch {
    // Ignore and fallback
  }

  let target = "/inbox";
  
  let hasHistory = false;
  try {
    hasHistory = typeof router?.canGoBack === "function" && router.canGoBack();
  } catch {}

  if (hasHistory && fallback) {
    target = fallback;
  } else if (currentPath) {
    target = getLogicalParent(currentPath);
  } else if (fallback) {
    target = fallback;
  }

  try {
    router.replace(target as Href);
  } catch {
    // Last resort fallback
    try {
      router.replace('/(main)/(tabs)/inbox' as Href);
    } catch {
      // Avoid any potential crash
    }
  }
}
