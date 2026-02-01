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
      return data as AppBskyActorDefs.ProfileViewDetailed;
    },
    enabled: !!actor && !!api,
    placeholderData: () => queryClient.getQueryData(["profile", actor]) as AppBskyActorDefs.ProfileViewDetailed | undefined,
    keepPreviousData: true,
    onSuccess: (data) => upsertProfileCache(data),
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

  const seoTitle = profile?.displayName ? `${profile.displayName} (@${profile.handle}) - ${APP_NAME}` : `@${actor} - ${APP_NAME}`;
  const seoDescription = profile?.description || t('profile.seoDescription', { actor: actor, defaultValue: `View profile of @${actor} on ${APP_NAME}.` });

  const handleOpenDetails = () => {
    setShowDetailsPanel(true);
  };

  const handleCloseDetails = () => {
    setShowDetailsPanel(false);
  };

  if (profileError) {
    return (
      <Stack flex={1} justify="center" align="center" style={{ backgroundColor: theme.colors.background }}>
        {/* TODO: Adicionar componente de erro */}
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

      {/* Details Panel - appears on right, pushes content on desktop */}
      {profile && (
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
