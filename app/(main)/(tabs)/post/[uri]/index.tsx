import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { PostScreen } from '@/features/post/PostScreen';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME, extractPostId, getExternalPostUrl, getPostPath } from '@/core/config';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { AppBskyFeedDefs, AppBskyFeedPost } from '@atproto/api';
import { useTranslation } from 'react-i18next';
import PostCardSkeleton from '@/features/post/components/card/PostCardSkeleton';

export default function PostPage() {
  const { uri: rawUri } = useLocalSearchParams<{ uri: string }>();
  const theme = useTheme();
  const { api } = useSession();
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const normalizedPathname = React.useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);

  // Normalize URI - handle array and decode
  const uri = React.useMemo(() => {
    if (!rawUri) return null;
    const uriStr = Array.isArray(rawUri) ? rawUri[0] : rawUri;
    // Decode the URI if it's encoded
    try {
      return decodeURIComponent(uriStr);
    } catch {
      return uriStr;
    }
  }, [rawUri]);

  console.log('[PostPage] Route Params:', {
    rawUri,
    rawType: typeof rawUri,
    decodedUri: uri
  });

  const isDebugMode = uri?.includes('debug-test');

  const { data: post, isLoading } = useQuery({
    queryKey: ["post-seo", uri],
    queryFn: async () => {
      if (!uri || !api) return null;
      console.log('[PostPage] Fetching post for URI:', uri);
      try {
        const { data } = await api.app.bsky.feed.getPostThread({ uri, depth: 0 });
        if (!AppBskyFeedDefs.isThreadViewPost(data.thread)) return null;
        return data.thread.post;
      } catch (e) {
        console.error('[PostPage] Error fetching post:', e);
        return null;
      }
    },
    enabled: !!uri && !!api && !isDebugMode,
    placeholderData: () => queryClient.getQueryData(["post", uri]) as AppBskyFeedDefs.PostView | undefined,
    keepPreviousData: true,
  });

  const record = post?.record as AppBskyFeedPost.Record | undefined;
  const cleanText = record?.text?.trim();

  React.useEffect(() => {
    if (!post?.author?.handle || !uri) return;
    const postId = extractPostId(uri);
    if (!postId) return;
    const targetPath = getPostPath(post.author.handle, postId);
    if (normalizedPathname === targetPath) return;
    router.replace(targetPath as any);
  }, [post?.author?.handle, uri, router, normalizedPathname]);

  // Try to get alt text from images if no caption
  let altText = '';
  const embed = post?.embed;

  if (embed && embed.$type === 'app.bsky.embed.images#view') {
    const imagesEmbed = embed as AppBskyFeedDefs.EmbedImagesView;
    altText = imagesEmbed.images[0]?.alt || '';
  } else if (embed && embed.$type === 'app.bsky.embed.recordWithMedia#view') {
    const mediaEmbed = embed as AppBskyFeedDefs.EmbedRecordWithMediaView;
    if (mediaEmbed.media.$type === 'app.bsky.embed.images#view') {
      const internalImages = mediaEmbed.media as AppBskyFeedDefs.EmbedImagesView;
      altText = internalImages.images[0]?.alt || '';
    } else if (mediaEmbed.media.$type === 'app.bsky.embed.external#view') {
      const externalEmbed = mediaEmbed.media as AppBskyFeedDefs.EmbedExternalView;
      altText = externalEmbed.external.title || externalEmbed.external.description || '';
    }
  } else if (embed && embed.$type === 'app.bsky.embed.external#view') {
    const externalEmbed = embed as AppBskyFeedDefs.EmbedExternalView;
    altText = externalEmbed.external.title || externalEmbed.external.description || '';
  }

  // Title: Caption -> Alt Text -> "Post"
  let titlePrefix = cleanText;
  if (!titlePrefix && altText) {
    titlePrefix = altText;
  }

  if (!titlePrefix) {
    titlePrefix = t('post.singlePost', 'Post');
  }

  // Truncate removed as per SEO request to keep full title
  // if (titlePrefix.length > 50) {
  //   titlePrefix = `${titlePrefix.substring(0, 50)}...`;
  // }

  const seoTitle = `${titlePrefix} - ${APP_NAME}`;

  // Description: Caption -> Alt Text -> Fallback
  const seoDescription = cleanText || altText || t('post.seoDescription', `View a post on ${APP_NAME}.`);
  const canonicalUrl = React.useMemo(() => {
    if (!post?.author?.handle || !uri) return undefined;
    const postId = extractPostId(uri);
    if (!postId) return undefined;
    return getExternalPostUrl(post.author.handle, postId);
  }, [post?.author?.handle, uri]);

  // Always call hooks before any conditional returns.
  if (!uri) {
    return (
      <View style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        padding: spacing.md,
      }}>
        <PostCardSkeleton />
        <View style={{ height: spacing.md }} />
        <PostCardSkeleton />
      </View>
    );
  }

  return (
    <>
      <SeoHead title={seoTitle} description={seoDescription} canonicalUrl={canonicalUrl} />

      <PostScreen uri={uri} initialPost={post || undefined} />
    </>
  );
}



