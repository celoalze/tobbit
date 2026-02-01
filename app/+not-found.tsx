import React from 'react';
import { usePathname, useRouter } from 'expo-router';
import ProfilePage from './(main)/(tabs)/profile/[actor]/index';

/**
 * Custom not-found handler.
 * - If the path is /@handle, render the profile page.
 * - Otherwise, redirect to inbox.
 */
export default function NotFound() {
  const router = useRouter();
  const pathname = usePathname();

  const normalizedPathname = React.useMemo(() => {
    const cleaned = pathname.replace(/\/\([^/]+\)/g, '');
    return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  }, [pathname]);

  if (normalizedPathname.startsWith('/@')) {
    const handle = normalizedPathname.slice(2).split('/')[0];
    if (handle) {
      return <ProfilePage actorOverride={decodeURIComponent(handle)} />;
    }
  }

  React.useEffect(() => {
    router.replace('/(main)/(tabs)/inbox');
  }, [router]);

  return null;
}
