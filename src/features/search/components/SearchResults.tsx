import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { ImageSource } from 'expo-image';
import { ProfileList } from '@/features/user';
import type { SearchFilter } from './FilterBar';
import { AppBskyActorDefs, AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedGallery } from '@atproto/api';
import { useSession } from '@/core/state/session';
import { useInfiniteQuery, keepPreviousData } from '@tanstack/react-query';
import Composer from '@/features/composer';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { FlashList } from '@shopify/flash-list';
import { List } from '@/design/components/lists/Lists';
import { AppText, Button, InboxStatus } from '@/design/components';
import { Grids } from '@/design/components/lists';
import { getProfilesBatched } from '@/core/utils/getProfilesBatched';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';
import { extractPostId, getPostPath, getProfilePath } from '@/core/config';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { useTranslation } from 'react-i18next';

interface SearchResultsProps {
  query: string;
  filter: SearchFilter;
  onProfilePress?: (handle: string) => void;
  ListHeaderComponent?: React.ReactElement;
  contentContainerStyle?: any;
}

interface PreparedSearchPost {
  id: string;
  feedItem: AppBskyFeedDefs.FeedViewPost;
  timeString: string;
  snippet: string;
  subtitleIcon?: string;
  preview: ReturnType<typeof getEmbedPreview>;
}

// Minimal helpers for search results (previews)
const hasImageEmbed = (embed: any): boolean => {
  if (!embed) return false;
  if (AppBskyEmbedImages.isView(embed)) return true;
  if (AppBskyEmbedGallery.isView(embed)) return true;
  if (AppBskyEmbedRecordWithMedia.isView(embed)) {
    const media = (embed as any).media;
    return AppBskyEmbedImages.isView(media) || AppBskyEmbedGallery.isView(media);
  }
  return false;
};

const hasExternalEmbed = (embed: any): boolean => {
  if (!embed) return false;
  if (AppBskyEmbedExternal.isView(embed)) return true;
  if (AppBskyEmbedRecordWithMedia.isView(embed)) {
    return AppBskyEmbedExternal.isView((embed as any).media);
  }
  return false;
};

const hasVideoEmbed = (embed: any): boolean => {
  if (!embed) return false;
  if (AppBskyEmbedVideo.isView(embed)) return true;
  if (AppBskyEmbedRecordWithMedia.isView(embed)) {
    return AppBskyEmbedVideo.isView((embed as any).media);
  }
  return false;
};

// Helper to extract preview data from embed (adapted from InboxStatus)
const getEmbedPreview = (embed: any) => {
  if (!embed) return null;

  let thumb: string | undefined;
  let isVideo = false;
  let isGallery = false;

  const hasImage = (e: any) => AppBskyEmbedImages.isView(e) || ((e as any)?.$type === 'app.bsky.embed.images#view');
  const hasGallery = (e: any) => AppBskyEmbedGallery.isView(e) || ((e as any)?.$type === 'app.bsky.embed.gallery#view');
  const hasVideo = (e: any) => AppBskyEmbedVideo.isView(e) || ((e as any)?.$type === 'app.bsky.embed.video#view');
  const hasExternal = (e: any) => AppBskyEmbedExternal.isView(e) || ((e as any)?.$type === 'app.bsky.embed.external#view');
  const hasRecordWithMedia = (e: any) => AppBskyEmbedRecordWithMedia.isView(e) || ((e as any)?.$type === 'app.bsky.embed.recordWithMedia#view');

  if (hasImage(embed)) {
    thumb = embed.images?.[0]?.thumb;
    if (embed.images?.length > 1) isGallery = true;
  } else if (hasGallery(embed)) {
    thumb = embed.items?.[0]?.thumbnail;
    if (embed.items?.length > 1) isGallery = true;
  } else if (hasVideo(embed)) {
    thumb = embed.thumbnail;
    isVideo = true;
  } else if (hasExternal(embed)) {
    thumb = embed.external?.thumb;
  } else if (hasRecordWithMedia(embed)) {
    const media = embed.media;
    if (hasImage(media)) {
      thumb = media.images?.[0]?.thumb;
      if (media.images?.length > 1) isGallery = true;
    } else if (hasGallery(media)) {
      thumb = media.items?.[0]?.thumbnail;
      if (media.items?.length > 1) isGallery = true;
    } else if (hasVideo(media)) {
      thumb = media.thumbnail;
      isVideo = true;
    } else if (hasExternal(media)) {
      thumb = media.external?.thumb;
    }
  }

  if (!thumb) return null;

  // Optimization: For images, use 'avatar_thumbnail' (128x128) instead of 'feed_thumbnail' (larger)
  let optimized: string | undefined;
  if (!isVideo && thumb.includes('/feed_thumbnail/')) {
    optimized = thumb.replace('/feed_thumbnail/', '/avatar_thumbnail/');
  }

  return { original: thumb, optimized, isVideo, isGallery };
};




export default function SearchResults({ query, filter, onProfilePress, ListHeaderComponent, contentContainerStyle }: SearchResultsProps) {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { api, agent } = useSession();

  const [composerVisible, setComposerVisible] = useState(false);
  const [replyTo, setReplyTo] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);
  const [quote, setQuote] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);

  // --- Profiles Search ---
  // SDK 0.22: parâmetro é `q` (`term` foi depreciado e o AppView ignora —
  // era isso que quebrava o filtro de perfis: retornava vazio/erro mudo).
  const {
    data: profilesData,
    isLoading: profilesLoading,
    isFetchingNextPage: profilesFetchingNext,
    fetchNextPage: profilesFetchNext,
    hasNextPage: profilesHasNext,
    isError: profilesIsError,
    error: profilesError,
    refetch: profilesRefetch,
  } = useInfiniteQuery<{ items: any[]; cursor?: string }, Error>({
    initialPageParam: undefined,
    queryKey: ['search-profiles', query],
    enabled: filter === 'profile' && !!query.trim() && !!api,
    placeholderData: keepPreviousData,
    getNextPageParam: (lastPage: any) => lastPage?.cursor ?? undefined,
    queryFn: async ({ pageParam, signal }) => {
      if (!api) return { items: [], cursor: undefined };

      const res = await (api.app.bsky.actor.searchActors as any)({
        q: query,
        limit: 25,
        cursor: pageParam,
      }, { signal });
      let items: any[] = res.data.actors ?? [];

      if (items.length) {
        const missing = items.filter((actor: any) => typeof actor.followersCount !== 'number').map((actor: any) => actor.did);
        if (missing.length) {
          try {
            const profilesByDid = await getProfilesBatched(api as any, missing, { priority: 'low' });
            items = items.map((actor: any) => {
              if (typeof actor.followersCount === 'number') return actor;
              const profile = profilesByDid[actor.did] as AppBskyActorDefs.ProfileViewDetailed | undefined;
              return { ...actor, followersCount: profile?.followersCount ?? 0 };
            });
          } catch {
            items = items.map((actor: any) => (typeof actor.followersCount === 'number' ? actor : { ...actor, followersCount: 0 }));
          }
        }
      }
      return { items, cursor: res.data.cursor };
    },
  });

  const flatProfiles = profilesData?.pages.flatMap((p) => p.items) ?? [];

  // --- Posts Search: UMA base por ordenação, filtros de mídia derivam dela.
  // Antes cada aba (foto/vídeo/link) refazia searchPosts limit:100 e filtrava
  // client-side por página: grade esparsa + N round-trips por tela (lentidão).
  // Agora: top/latest têm base própria; photo/video/link compartilham a base
  // 'media' (sort default) e o grid se auto-preenche até ter densidade.
  const isMediaFilter = filter === 'photo' || filter === 'video' || filter === 'link';
  const postsSort = filter === 'latest' ? 'latest' : filter === 'top' ? 'top' : 'media';
  const {
    data: postsData,
    isLoading: postsLoading,
    isFetchingNextPage: postsFetchingNext,
    fetchNextPage: postsFetchNext,
    hasNextPage: postsHasNext,
    isError: postsIsError,
    error: postsError,
    refetch: postsRefetch,
  } = useInfiniteQuery<{ items: AppBskyFeedDefs.FeedViewPost[]; cursor?: string }, Error>({
    initialPageParam: undefined,
    queryKey: ['search-posts', query, postsSort],
    enabled: filter !== 'profile' && !!query.trim() && !!api,
    placeholderData: keepPreviousData,
    getNextPageParam: (lastPage: any) => lastPage?.cursor ?? undefined,
    queryFn: async ({ pageParam, signal }) => {
      if (!agent?.session || !api) return { items: [], cursor: undefined };

      const params: any = { q: query, limit: 50 };
      if (pageParam) params.cursor = pageParam;
      if (postsSort === 'latest') params.sort = 'latest';
      if (postsSort === 'top') params.sort = 'top';

      const res = await (api.app.bsky.feed.searchPosts as any)(params, { signal });
      const posts: AppBskyFeedDefs.PostView[] =
        (res.data as any).posts ??
        ((res.data as any).feed ? (res.data as any).feed.map((f: any) => f.post) : []);

      const items: AppBskyFeedDefs.FeedViewPost[] = posts.map((post) => ({
        post,
      }));
      return { items: filterFeedItemsForApp(items), cursor: res.data.cursor ?? undefined };
    }
  });

  const flatPosts = postsData?.pages.flatMap((p) => p.items) ?? [];

  // Derivação por aba: top/latest mostram tudo; mídia filtra por embed.
  const visiblePosts = useMemo(() => {
    if (filter === 'photo') return flatPosts.filter((it) => hasImageEmbed(it.post.embed));
    if (filter === 'video') return flatPosts.filter((it) => hasVideoEmbed(it.post.embed));
    if (filter === 'link') return flatPosts.filter((it) => hasExternalEmbed(it.post.embed));
    return flatPosts;
  }, [flatPosts, filter]);

  // Auto-fill da grade: mídia é minoria nos resultados — busca mais páginas
  // sozinho (limitado) até a grade ter densidade, em vez de exigir paginação
  // manual para cada punhado de fotos.
  const MEDIA_GRID_MIN = 12;
  const MEDIA_AUTOFILL_MAX_PAGES = 3;
  const autofillUsedRef = React.useRef(0);
  const autofillKey = `${query}|${filter}`;
  useEffect(() => {
    autofillUsedRef.current = 0;
  }, [autofillKey]);
  useEffect(() => {
    if (!isMediaFilter) return;
    if (postsLoading || postsFetchingNext) return;
    if (!postsHasNext) return;
    if (visiblePosts.length >= MEDIA_GRID_MIN) return;
    if (autofillUsedRef.current >= MEDIA_AUTOFILL_MAX_PAGES) return;
    autofillUsedRef.current += 1;
    void postsFetchNext();
  }, [isMediaFilter, postsLoading, postsFetchingNext, postsHasNext, visiblePosts.length, postsFetchNext]);

  const preparedPosts = useMemo<PreparedSearchPost[]>(() => {
    const nowTs = Date.now();
    return visiblePosts.map((feedItem) => {
      const { post } = feedItem;
      const { record, embed } = post;
      const indexedAtTs = Date.parse(post.indexedAt);
      const diff = (nowTs - indexedAtTs) / 1000;
      let timeString = '';
      if (diff < 60) timeString = t('time.now');
      else if (diff < 3600) timeString = `${Math.floor(diff / 60)}m`;
      else if (diff < 86400) timeString = `${Math.floor(diff / 3600)}h`;
      else timeString = Number.isFinite(indexedAtTs)
        ? new Date(indexedAtTs).toLocaleDateString()
        : new Date(post.indexedAt).toLocaleDateString();

      let snippet = (record as any).text || '';
      let subtitleIcon: string | undefined;
      if (hasImageEmbed(embed)) subtitleIcon = 'image';
      if (hasVideoEmbed(embed)) subtitleIcon = 'video';
      if (hasExternalEmbed(embed)) subtitleIcon = 'link';
      if (!snippet) {
        if (hasImageEmbed(embed)) snippet = t('media.image_description');
        else if (hasVideoEmbed(embed)) snippet = t('media.video_description');
        else if (hasExternalEmbed(embed)) snippet = t('media.link_description');
      }

      return {
        id: post.uri,
        feedItem,
        timeString,
        snippet,
        subtitleIcon,
        preview: getEmbedPreview(embed),
      };
    });
  }, [visiblePosts]);

  useEffect(() => {
    if (!preparedPosts.length) return;
    preparedPosts.forEach(({ feedItem }) => {
      const post = feedItem.post;
      if (post?.author) {
        upsertProfileCache(post.author);
      }
      if (post?.uri) {
        queryClient.setQueryData(['post', post.uri], (existing: any) => existing ?? post);
      }
    });
  }, [preparedPosts]);

  const handleProfilePressLocal = useCallback((handle: string) => {
    if (onProfilePress) {
      onProfilePress(handle);
    } else {
      router.push(getProfilePath(handle) as any);
    }
  }, [onProfilePress, router]);

  const renderPostItem = useCallback(({ item }: { item: PreparedSearchPost }) => {
    const { post } = item.feedItem;
    const { author } = post;

    return (
      <InboxStatus
        profile={author}
        subtitle={item.snippet}
        subtitleIcon={item.subtitleIcon}
        time={item.timeString}
        preview={item.preview}
        onPress={() => {
          const postId = extractPostId(post.uri);
          const handle = post.author?.handle;
          if (handle && postId) {
            router.push(getPostPath(handle, postId) as any);
            return;
          }
          router.push(`/post/${encodeURIComponent(post.uri)}` as any);
        }}
        style={{ backgroundColor: 'transparent' }}
      />
    );
  }, [router]);

  // New Render Item for Grid
  const renderGridItem = useCallback(({ item }: { item: PreparedSearchPost }) => {
    const { post } = item.feedItem;
    const preview = item.preview;

    // If no preview, fallback/skip (though filter should ensure image/video)
    // For now, render empty view or generic placeholder?
    // Filtering logic in query ensures we mostly have them, but let's be safe.
    if (!preview?.original) {
      return <View style={{ flex: 1, aspectRatio: 1, backgroundColor: theme.colors.surface }} />;
    }

    return (
      <Grids.Item
        variant="cover"
        source={(preview.optimized ? [
          { uri: preview.optimized },
          { uri: preview.original }
        ] : { uri: preview.original }) as ImageSource}
        recyclingKey={post.uri}
        onPress={() => {
          const postId = extractPostId(post.uri);
          const handle = post.author?.handle;
          if (handle && postId) {
            router.push(getPostPath(handle, postId) as any);
            return;
          }
          router.push(`/post/${encodeURIComponent(post.uri)}` as any);
        }}
        icon={preview.isVideo ? "play-circle-filled" : (preview.isGallery ? "copy-filled" : undefined)}
      />
    );
  }, [router, theme]);


  if (filter === 'profile') {
    return (
      <ProfileList
        users={flatProfiles as any}
        onUserPress={(u) => handleProfilePressLocal(u.handle)}
        showFollowButton
        showUserStats={false}
        onLoadMore={() => {
          if (profilesHasNext && !profilesFetchingNext) {
            profilesFetchNext();
          }
        }}
        hasMore={!!profilesHasNext}
        loading={profilesFetchingNext}
        ListHeaderComponent={ListHeaderComponent}
        contentContainerStyle={contentContainerStyle}
        variant="list"
        ListEmptyComponent={
          profilesIsError ? (
            <View style={{ padding: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
              <AppText style={{ color: theme.colors.textSecondary }}>
                {t('common.errorLoading')}
              </AppText>
              <Button
                label={t('common.retry') || 'Retry'}
                variant="secondary"
                size="sm"
                onPress={() => profilesRefetch()}
              />
            </View>
          ) : profilesLoading && flatProfiles.length === 0 ? (
            <View style={{ padding: spacing.xl, alignItems: 'center' }}>
              <ActivityIndicator />
            </View>
          ) : undefined
        }
      />
    );
  }

  // Define if we are in Grid Mode
  const isGrid = filter === 'photo' || filter === 'video';

  // Render Posts List (Grid or List)
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Composer
        visible={composerVisible}
        onClose={() => {
          setComposerVisible(false);
          setReplyTo(undefined);
          setQuote(undefined);
        }}
        replyTo={replyTo}
        quote={quote}
        onPost={() => { }}
      />

      {isGrid ? (
        <Grids
          data={preparedPosts}
          renderItem={renderGridItem}
          numColumns={3}
          keyExtractor={(item) => item.id}
          getItemType={() => 'photo'}
          drawDistance={800}
          onEndReached={() => {
            if (postsHasNext && !postsFetchingNext) {
              postsFetchNext();
            }
          }}
          onEndReachedThreshold={0.5}
          ListHeaderComponent={ListHeaderComponent}
          ListFooterComponent={
            postsFetchingNext ? (
              <View style={{ padding: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator />
              </View>
            ) : null
          }
          ListEmptyComponent={
            postsLoading ? (
              <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                <ActivityIndicator />
              </View>
            ) : postsIsError ? (
              <View style={{ padding: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
                <AppText style={{ color: theme.colors.textSecondary }}>
                  {t('common.errorLoading')}
                </AppText>
                <Button
                  label={t('common.retry') || 'Retry'}
                  variant="secondary"
                  size="sm"
                  onPress={() => postsRefetch()}
                />
              </View>
            ) : (
              <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                <AppText style={{ color: theme.colors.textSecondary }}>
                  {t('search.noResultsFound')}
                </AppText>
              </View>
            )
          }
          // Add some padding to generic container if needed
          contentContainerStyle={contentContainerStyle}
        />
      ) : (
        <FlashList
          data={preparedPosts}
          renderItem={renderPostItem}
          keyExtractor={(item) => item.id}
          getItemType={() => 'post'}
          drawDistance={600}
          onEndReached={() => {
            if (postsHasNext && !postsFetchingNext) {
              postsFetchNext();
            }
          }}
          onEndReachedThreshold={0.5}
          ListHeaderComponent={ListHeaderComponent}
          ListFooterComponent={
            postsFetchingNext ? (
              <View style={{ padding: spacing.md }}>
                <ActivityIndicator />
              </View>
            ) : null
          }
          ListEmptyComponent={
            postsLoading ? (
              <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                <ActivityIndicator />
              </View>
            ) : postsIsError ? (
              <View style={{ padding: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
                <AppText style={{ color: theme.colors.textSecondary }}>
                  {t('common.errorLoading')}
                </AppText>
                <Button
                  label={t('common.retry') || 'Retry'}
                  variant="secondary"
                  size="sm"
                  onPress={() => postsRefetch()}
                />
              </View>
            ) : (
              <View style={{ padding: spacing.xl, alignItems: 'center' }}>
                <AppText style={{ color: theme.colors.textSecondary }}>
                  {t('search.noResultsFound')}
                </AppText>
              </View>
            )
          }
          contentContainerStyle={contentContainerStyle}
        />
      )}
    </View>
  );
}

