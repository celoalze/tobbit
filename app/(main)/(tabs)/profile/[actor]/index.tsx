import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from '@/design/components/lists';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { ProfileDetailsPanel } from '@/features/profile/screens/ProfileDetailsPanel';
import { AppBskyActorDefs } from '@atproto/api';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { getProfilePath } from '@/core/config';
import { useLayout } from '@/core/contexts/LayoutContext';

import { useTranslation } from 'react-i18next';

interface ProfilePageProps {
  actorOverride?: string;
}

export default function ProfilePage({ actorOverride }: ProfilePageProps = {}) {
  const { actor: actorParam } = useLocalSearchParams<{ actor: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const theme = useTheme();
  const { api } = useSession();
  const { t } = useTranslation();
  const normalizedPathname = React.useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);
  const actor = React.useMemo(() => {
    const raw = actorOverride ?? actorParam;
    if (!raw) return null;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [actorOverride, actorParam]);

  // State to control details panel visibility
  const [showDetailsPanel, setShowDetailsPanel] = React.useState(false);

  React.useEffect(() => {
    if (!actor || actor.startsWith('did:')) return;
    if (!normalizedPathname.startsWith('/profile/')) return;
    router.replace(getProfilePath(actor) as any);
  }, [actor, normalizedPathname, router]);

  // Buscar dados do perfil
  const {
    data: profile,
    isLoading: profileIsLoading,
    isFetching: profileIsFetching,
    refetch: refetchProfile,
    error: profileError,
  } = useQuery({
    queryKey: ["profile", actor],
    queryFn: async () => {
      if (!actor || !api) return null;
      const { data } = await api.getProfile({ actor });
      const detailed = data as AppBskyActorDefs.ProfileViewDetailed;
      upsertProfileCache(detailed);
      return detailed;
    },
    enabled: !!actor && !!api,
    placeholderData: (prev) => prev ?? (queryClient.getQueryData(["profile", actor]) as AppBskyActorDefs.ProfileViewDetailed | undefined),
    staleTime: 1000 * 60, // 1 minute
    refetchOnMount: false,
    refetchOnReconnect: true,
  });

  const profileIsPartial = !!profile && (
    profile.followersCount === undefined ||
    profile.followsCount === undefined ||
    profile.postsCount === undefined
  );

  React.useEffect(() => {
    if (profileIsPartial && !profileIsFetching) {
      refetchProfile();
    }
  }, [profileIsPartial, profileIsFetching, refetchProfile]);

  const { layoutMode, setDetailContent, setShowDetailsPanel: setGlobalShowDetails } = useLayout();

  const seoTitle = profile?.displayName ? `${profile.displayName} (@${profile.handle}) - ${APP_NAME}` : `@${actor} - ${APP_NAME}`;
  const seoDescription = profile?.description || t('profile.seoDescription', { actor, appName: APP_NAME });

  const handleOpenDetails = React.useCallback(() => {
    if (layoutMode === 'wide') {
      setGlobalShowDetails(true);
    } else {
      setShowDetailsPanel(true);
    }
  }, [layoutMode, setGlobalShowDetails]);

  const handleCloseDetails = React.useCallback(() => {
    if (layoutMode === 'wide') {
      setGlobalShowDetails(false);
    } else {
      setShowDetailsPanel(false);
    }
  }, [layoutMode, setGlobalShowDetails]);

  // Sync profile details panel with global layout Column 3 in wide mode
  React.useEffect(() => {
    if (layoutMode === 'wide' && profile) {
      setDetailContent(
        <ProfileDetailsPanel
          profile={profile}
          isVisible={true}
          onClose={handleCloseDetails}
        />
      );
    } else {
      setDetailContent(null);
    }

    return () => {
      setDetailContent(null);
    };
  }, [layoutMode, profile, setDetailContent, handleCloseDetails]);

  if (profileError) {
    return (
      <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
        <View />
      </Stack>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <SeoHead title={seoTitle} description={seoDescription} />

      {/* Main Profile Content - flex: 1 to take remaining space */}
      <View style={styles.profileContainer}>
        <ProfileScreen
          actor={actor!}
          profile={profile}
          profileIsLoading={profileIsLoading}
          onOpenDetails={handleOpenDetails}
        />
      </View>

      {/* Details Panel - appears on right, pushes content on desktop/tablet/mobile inline */}
      {profile && layoutMode !== 'wide' && (
        <ProfileDetailsPanel
          profile={profile}
          isVisible={showDetailsPanel}
          onClose={handleCloseDetails}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    height: '100%',
  },
  profileContainer: {
    flex: 1,
    minWidth: 0, // Allow shrinking
  },
});
