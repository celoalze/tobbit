import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { Header } from '@/design/components/header';
import { ProfileList, User } from '@/features/user';
import { Spinner } from '@/design/components/progress';
import { useRouter } from 'expo-router';
import { getProfilePath } from '@/core/config';
import { safeGoBack } from '@/core/utils';
import { AppBskyActorDefs } from '@atproto/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getProfilesBatched } from '@/core/utils/getProfilesBatched';

const PAGE_SIZE = 15;

interface FollowersPage {
  users: User[];
  cursor?: string | undefined;
}

export default function FollowersScreen() {
  // Obtém o handle (actor) da rota
  const { actor } = useLocalSearchParams<{ actor: string }>();
  const router = useRouter();
  const { agent, publicAgent } = useSession();
  const api = agent?.session ? agent : publicAgent;
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // Query para buscar seguidores com paginação infinita
  const {
    data,
    isLoading,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
  } = useInfiniteQuery<FollowersPage>({
    queryKey: ['profile-followers', actor],
    enabled: !!actor && !!api,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      if (!actor || !api) return { users: [], cursor: undefined };
      const res = await (api as any).app.bsky.graph.getFollowers({
        actor,
        limit: PAGE_SIZE,
        cursor: pageParam,
      });
      const users: User[] = (res?.data?.followers || []).map((u: any) => ({
        did: u.did,
        handle: u.handle,
        displayName: u.displayName,
        avatar: u.avatar,
        description: u.description,
        followersCount: u.followersCount,
        followingCount: u.followsCount,
        postsCount: u.postsCount,
        viewer: u.viewer,
      }));

      const missing = users.filter((u) => typeof u.followersCount !== 'number').map((u) => u.did);
      if (missing.length === 0) return { users, cursor: res?.data?.cursor };

      try {
        const profilesByDid = await getProfilesBatched(api as any, missing, { priority: 'low' });
        const enriched = users.map((user) => {
          if (typeof user.followersCount === 'number') return user;
          const profile = profilesByDid[user.did] as AppBskyActorDefs.ProfileViewDetailed | undefined;
          return { ...user, followersCount: profile?.followersCount ?? 0 };
        });
        return { users: enriched, cursor: res?.data?.cursor };
      } catch {
        const enriched = users.map((user) => (typeof user.followersCount === 'number' ? user : { ...user, followersCount: 0 }));
        return { users: enriched, cursor: res?.data?.cursor };
      }
    },
    getNextPageParam: (lastPage) => lastPage.cursor ?? undefined,
  });

  // Concatena páginas em um único array de usuários
  const users = useMemo(() => data?.pages.flatMap((p) => p.users) ?? [], [data]);

  // Handler para carregar mais itens ao atingir o fim da lista
  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleUserPress = useCallback((user: User) => {
    router.push(getProfilePath(user.handle) as any);
  }, [router]);

  /* --------------------- Back Navigation --------------------- */
  const handleBack = () => {
    if (!actor) {
      safeGoBack(router);
      return;
    }
    safeGoBack(router, getProfilePath(actor) as any);
  };

  // Se estiver carregando inicialmente, mostra spinner centralizado
  if (isLoading && !data) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <Spinner />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
      {/* Lista de usuários */}
      <ProfileList
        users={users}
        loading={isLoading && !!data}
        onLoadMore={handleLoadMore}
        hasMore={!!hasNextPage}
        emptyMessage={t('profile.noFollowers', 'No followers found')}
        onUserPress={handleUserPress}
        ListHeaderComponent={
          <Header titleKey="common.followers" showBackButton onBackPress={handleBack} variant="compact" />
        }
      />
    </View>
  );
}
