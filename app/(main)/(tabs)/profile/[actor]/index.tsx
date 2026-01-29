import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from '@/design/components/lists';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { ProfileDetailsPanel } from '@/features/profile/screens/ProfileDetailsPanel';

import { Skeleton } from '@/design/components/progress';
import { AppBskyActorDefs } from '@atproto/api';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';

import { spacing } from '@/design/tokens/spacing';
import PostCardSkeleton from '@/features/feed/PostCardSkeleton';

import { useTranslation } from 'react-i18next';

export default function ProfilePage() {
  const { actor } = useLocalSearchParams<{ actor: string }>();
  const theme = useTheme();
  const { api } = useSession();
  const { t } = useTranslation();

  // State to control details panel visibility
  const [showDetailsPanel, setShowDetailsPanel] = React.useState(false);

  // Buscar dados do perfil
  const {
    data: profile,
    isLoading: profileIsLoading,
    error: profileError,
  } = useQuery({
    queryKey: ["profile", actor],
    queryFn: async () => {
      if (!actor || !api) return null;
      const { data } = await api.getProfile({ actor });
      return data as AppBskyActorDefs.ProfileViewDetailed;
    },
    enabled: !!actor && !!api,
    staleTime: 1000 * 60, // 1 minute
    refetchOnMount: false,
    refetchOnReconnect: true,
  });

  const seoTitle = profile?.displayName ? `${profile.displayName} (@${profile.handle}) - ${APP_NAME}` : `@${actor} - ${APP_NAME}`;
  const seoDescription = profile?.description || t('profile.seoDescription', { actor: actor, defaultValue: `View profile of @${actor} on ${APP_NAME}.` });

  const handleOpenDetails = () => {
    setShowDetailsPanel(true);
  };

  const handleCloseDetails = () => {
    setShowDetailsPanel(false);
  };

  if (profileIsLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <View style={{ padding: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Skeleton width={64} height={64} borderRadius={32} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Skeleton width="60%" height={16} style={{ marginBottom: spacing.xs }} />
              <Skeleton width="40%" height={14} />
            </View>
          </View>
          <View style={{ marginTop: spacing.md }}>
            <Skeleton width="90%" height={14} style={{ marginBottom: spacing.xs }} />
            <Skeleton width="70%" height={14} />
          </View>
        </View>
        <View style={{ paddingHorizontal: spacing.md }}>
          <PostCardSkeleton />
          <View style={{ height: spacing.md }} />
          <PostCardSkeleton />
          <View style={{ height: spacing.md }} />
          <PostCardSkeleton />
        </View>
      </View>
    );
  }

  if (profileError || !profile) {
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
