import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { ImageSource } from 'expo-image';
import { ProfileList } from '@/features/user';
import type { SearchFilter } from './FilterBar';
import { AppBskyActorDefs, AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedGallery } from '@atproto/api';
import { useSession } from '@/core/state/session';
import { useInfiniteQuery } from '@tanstack/react-query';
import Composer from '@/features/composer';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { FlashList } from '@shopify/flash-list';
import { List } from '@/design/components/lists/Lists';
import { AppText } from '@/design/components';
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

// Helper to extract preview data from embed (adapted from PostRow)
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
  const {
    data: profilesData,
    isLoading: profilesLoading,
    isFetchingNextPage: profilesFetchingNext,
    fetchNextPage: profilesFetchNext,
    hasNextPage: profilesHasNext,
  } = useInfiniteQuery<{ items: any[]; cursor?: string }, Error>({
    initialPageParam: undefined,
    queryKey: ['search-profiles', query],
    enabled: filter === 'profile' && !!query.trim() && !!api,
    getNextPageParam: (lastPage: any) => lastPage?.cursor ?? undefined,
    queryFn: async ({ pageParam }) => {
      if (!api) return { items: [], cursor: undefined };

      const res = await (api.app.bsky.actor.searchActors as any)({
        term: query,
        limit: 25,
        cursor: pageParam,
      });
      let items: any[] = res.data.actors;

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

  // --- Posts Search ---
  const {
    data: postsData,
    isLoading: postsLoading,
    isFetchingNextPage: postsFetchingNext,
    fetchNextPage: postsFetchNext,
    hasNextPage: postsHasNext,
  } = useInfiniteQuery<{ items: AppBskyFeedDefs.FeedViewPost[]; cursor?: string }, Error>({
    initialPageParam: undefined,
    queryKey: ['search-posts', query, filter],
    enabled: filter !== 'profile' && !!query.trim() && !!api,
    getNextPageParam: (lastPage: any) => lastPage?.cursor ?? undefined,
    queryFn: async ({ pageParam }) => {
      if (!agent?.session || !api) return { items: [], cursor: undefined };

      const isFiltered = filter === 'photo' || filter === 'video' || filter === 'link';
      const LIMIT_PER_FETCH = isFiltered ? 100 : 50;
      const params: any = {
        q: query,
        limit: LIMIT_PER_FETCH
      };
      if (pageParam) params.cursor = pageParam;
      if (filter === 'latest') params.sort = 'latest';
      if (filter === 'top') params.sort = 'top';

      let posts: AppBskyFeedDefs.PostView[] = [];
      let cursor: string | undefined = undefined;

      try {
        const res = await (api.app.bsky.feed.searchPosts as any)(params);
        posts =
          (res.data as any).posts ??
          ((res.data as any).feed ? (res.data as any).feed.map((f: any) => f.post) : []);
        cursor = res.data.cursor ?? undefined;
      } catch (e) {
        console.error('Search fetch error', e);
        return { items: [], cursor: undefined };
      }

      if (filter === 'photo') {
        posts = posts.filter((p) => hasImageEmbed(p.embed));
      } else if (filter === 'video') {
        posts = posts.filter((p) => hasVideoEmbed(p.embed));
      } else if (filter === 'link') {
        posts = posts.filter((p) => hasExternalEmbed(p.embed));
      }

      const items: AppBskyFeedDefs.FeedViewPost[] = posts.map((post) => ({
        post,
      }));
      return { items: filterFeedItemsForApp(items), cursor };
    }
  });

  const flatPosts = postsData?.pages.flatMap((p) => p.items) ?? [];

  const preparedPosts = useMemo<PreparedSearchPost[]>(() => {
    const nowTs = Date.now();
    return flatPosts.map((feedItem) => {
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
  }, [flatPosts]);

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

    const titleNode = (
      <AppText variant="body" numberOfLines={1}>
        <AppText style={{ fontWeight: 'bold' }}>{author.displayName || author.handle}</AppText>
        <AppText style={{ color: theme.colors.textSecondary, fontSize: fontSize.xs }}>   {item.timeString}</AppText>
      </AppText>
    );

    const descriptionNode = (
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
        {item.subtitleIcon && (
          <View style={{ marginRight: 4 }}>
            <List.Icon name={item.subtitleIcon as any} size={14} color={theme.colors.textSecondary} />
          </View>
        )}
        <AppText variant="captionMuted" numberOfLines={1} style={{ flex: 1 }}>
          {item.snippet}
        </AppText>
      </View>
    );

    const rightNode = item.preview ? (
      <View style={{ position: 'relative', width: 56, height: 56 }}>
        <List.Image
          source={(item.preview.optimized ? [
            { uri: item.preview.optimized },
            { uri: item.preview.original }
          ] : { uri: item.preview.original }) as ImageSource}
          size="md"
          variant="rounded"
        />
        {item.preview.isVideo && (
          <View style={{
            position: 'absolute',
            top: 0, bottom: 0, left: 0, right: 0,
            justifyContent: 'center', alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.3)',
            borderRadius: 8
          }}>
            <List.Icon name="play-circle" size={24} color="#FFFFFF" />
          </View>
        )}
      </View>
    ) : undefined;

    return (
      <List.Item
        title={titleNode}
        description={descriptionNode}
        left={(
          <List.Avatar
            src={author.avatar}
            name={author.displayName || author.handle}
            size={48}
          />
        )}
        right={rightNode}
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
        align="center"
      />
    );
  }, [router, theme.colors.textSecondary]);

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

