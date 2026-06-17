import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, KeyboardAvoidingView, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';

import { useSession } from '@/core/state/session';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLayout } from '@/core/contexts/LayoutContext';
import { useLocalSearchParams, useRouter, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/design/components/progress';
import { safeGoBack } from '@/core/utils';
import { getProfilePath } from '@/core/config';
import { AppBskyFeedDefs } from '@atproto/api';
import { TopLevelReply, ReplyInput, useReplyThread } from '@/features/post/replies';
import { useRelatedPosts } from '@/features/post/related-posts/useRelatedPosts';
import PostCard from '@/features/post/components/card/PostCard';
import PostCardSkeleton from '@/features/post/components/card/PostCardSkeleton';
import { FAB } from '@/design/components/buttons';
import { Header } from '@/design/components/header';
import { spacing } from '@/design/tokens/spacing';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { AppText } from '@/design/components';


interface PostScreenProps {
  uri: string;
  initialPost?: AppBskyFeedDefs.PostView;
}

export function PostScreen({ uri, initialPost }: PostScreenProps) {
  const insets = useSafeAreaInsets();
  // Remove manual isDesktop layout check, use rowStyle logic
  const theme = useTheme();
  const { agent, api } = useSession();
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { activeSection, sectionHistory } = useLayout();
  const queryClient = useQueryClient();
  const [replyText, setReplyText] = useState('');
  const [showRelatedPosts, setShowRelatedPosts] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const listRef = useRef<any>(null);
  const showBackToTopRef = useRef(false);

  const handleScroll = useCallback((event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const shouldShow = offsetY > 500;
    if (shouldShow !== showBackToTopRef.current) {
      showBackToTopRef.current = shouldShow;
      setShowBackToTop(shouldShow);
    }
  }, []);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);



  const { fromProfile, fromSearch, searchQuery: queryParam, filter: filterParam } = useLocalSearchParams<{ fromProfile?: string; fromSearch?: string; searchQuery?: string; filter?: string }>();

  // Helpers for Web Layout Centering
  // The outer view takes full width to allow scrollbar on the edge.
  // The inner view centers the content to max 600px.
  const renderWebWrapper = useCallback((content: React.JSX.Element | null): React.JSX.Element | null => {
    if (!content) return null;
    if (Platform.OS !== 'web') return content;
    return (
      <View style={{ width: '100%', alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 600 }}>
          {content}
        </View>
      </View>
    );
  }, []);

  const cachedPost = queryClient.getQueryData<AppBskyFeedDefs.PostView>(['post', uri]);

  const {
    data: thread,
    isLoading: isLoadingPost,
    error: postError,
  } = useQuery({
    queryKey: ['post-thread', uri],
    queryFn: async () => {
      try {
        const response = await api.app.bsky.feed.getPostThread({
          uri,
          depth: 1,
        });
        return response.data.thread;
      } catch (error) {
        console.error('🔴 Erro ao buscar post:', error);
        throw error;
      }
    },
    enabled: !!agent && !!uri && !uri.includes('debug-test'),
    placeholderData: (initialPost || cachedPost) ? {
      $type: 'app.bsky.feed.defs#threadViewPost',
      post: (initialPost || cachedPost) as AppBskyFeedDefs.PostView,
      replies: [],
    } : undefined,
  });
  const isLoadingReplies = isLoadingPost;
  const replies = (thread && 'replies' in thread ? (thread.replies || []) : []) as any[];

  const threadState = useReplyThread(replies?.length || 0);
  const visibleReplies = React.useMemo(() => {
    return replies ? replies.slice(0, threadState.visibleCount) : [];
  }, [replies, threadState.visibleCount]);

  const postData = thread && 'post' in thread ? thread.post : undefined;
  const mainPostItem = React.useMemo(() => {
    if (!postData) return null;
    return {
      post: postData,
      reason: undefined,
      reply: (thread as any)?.parent ? {
        root: (thread as any).parent,
        parent: (thread as any).parent
      } : undefined
    };
  }, [postData, thread]);

  // Use the new hook for related posts
  const {
    posts: relatedPosts,
    isLoading: isLoadingRelated,
    hasNextPage: hasMoreRelated,
    fetchNextPage: loadMoreRelated,
    isFetchingNextPage: isFetchingMoreRelated
  } = useRelatedPosts({
    post: postData as any,
    enabled: showRelatedPosts && !!postData
  });

  // Auto-enable related posts when there are no replies to scroll through
  // (onEndReached won't fire if there's no content to scroll)
  useEffect(() => {
    if (!isLoadingReplies && replies && replies.length === 0) {
      setShowRelatedPosts(true);
    }
  }, [isLoadingReplies, replies]);

  // Combine Data Sources for FlashList
  const listData = React.useMemo(() => {
    const data: any[] = [...visibleReplies];

    // Add related posts section header and items if enabled
    if (showRelatedPosts) {
      if (relatedPosts.length > 0 || isLoadingRelated) {
        data.push({ _type: 'related-header', id: 'related-header' });
      }

      if (isLoadingRelated && relatedPosts.length === 0) {
        // Initial loading skeletons for related posts
        data.push(...Array.from({ length: 3 }).map((_, i) => ({ _type: 'related-skeleton', id: `related-skeleton-${i}` })));
      } else {
        data.push(...relatedPosts.map((p: AppBskyFeedDefs.FeedViewPost) => ({ _type: 'related-post', id: `related-${p.post.uri}`, item: p })));
      }

      if (isFetchingMoreRelated) {
        data.push({ _type: 'related-loader', id: 'related-loader' });
      }

      // End of related posts message
      if (!hasMoreRelated && !isFetchingMoreRelated && relatedPosts.length > 0) {
        data.push({ _type: 'related-end', id: 'related-end' });
      }
    }

    return data;
  }, [visibleReplies, relatedPosts, showRelatedPosts, isLoadingRelated, isFetchingMoreRelated, hasMoreRelated]);


  // ... (Handlers remain same)
  const handleBackPress = () => {
    if (fromSearch && queryParam) {
      const q = Array.isArray(queryParam) ? queryParam[0] : queryParam;
      const filter = filterParam as string | undefined;

      router.replace({
        pathname: '/(main)/(tabs)/search',
        params: {
          q: q || '',
          filter: filter
        }
      });
      return;
    }

    if (fromProfile) {
      safeGoBack(router, getProfilePath(fromProfile), pathname);
      return;
    }

    const fallbackPath = sectionHistory?.[activeSection] || `/${activeSection}`;
    safeGoBack(router, fallbackPath, pathname);
  };

  const handleProfilePress = useCallback((handle: string) => {
    router.push(getProfilePath(handle) as any);
  }, [router]);

  const handleReplyPrefill = useCallback((reply: any) => {
    setReplyText(`@${reply.post.author.handle} `);
  }, []);

  const handleReplySubmit = useCallback(async () => {
    if (!replyText.trim() || !postData) return;
    try {
      await agent.post({
        text: replyText,
        reply: {
          root: { uri: postData.uri, cid: postData.cid },
          parent: { uri: postData.uri, cid: postData.cid },
        },
      });
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['post-thread', uri] });
    } catch (e) {
      console.error("Reply failed", e);
    }
  }, [agent, postData, queryClient, replyText, uri]);

  // --- Loading & Error States with Memoized Structure ---

  // 1. Initial Loading State (Show Header + Skeletons)
  if (isLoadingPost) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
        <Header
          showBackButton
          borderBottom
          title={t('post.thread')}
          onBackPress={handleBackPress}
        />
        {renderWebWrapper(
          <View style={{ padding: spacing.md }}>
            <PostCardSkeleton />
            <View style={{ height: spacing.md }} />
            <PostCardSkeleton />
            <View style={{ height: spacing.md }} />
            <PostCardSkeleton />
          </View>
        )}
      </View>
    );
  }

  // 2. Error State (Show Header + Error Message)
  if (postError || !thread || !('post' in thread)) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
        <Header
          showBackButton
          borderBottom
          title={t('post.thread')}
          onBackPress={handleBackPress}
        />
        {renderWebWrapper(
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', height: '100%' }}>
            <Icon name="warning" size={48} color={theme.colors.error} />
            <AppText style={{ color: theme.colors.error, marginTop: 16 }}>
              {postError ? t('post.errorLoadingPost') : t('post.postNotFound')}
            </AppText>
          </View>
        )}
      </View>
    );
  }

  // Components for FlashList
  const renderHeader = useCallback(() => {
    // Header Content
    const showEmptyState = !isLoadingReplies && (!replies || replies.length === 0);

    const mainContent = (
      <>
        {mainPostItem && (
          <PostCard
            item={mainPostItem}
            isActive={true}
          />
        )}
        <View style={{
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          marginTop: 0,
        }}>
          <AppText style={{
            fontSize: fontSize.sm,
            fontWeight: fontWeight.semiBold,
            color: theme.colors.textPrimary,
          }}>
            {replies && replies.length > 0 ? `${replies.length} comments` : t('post.discussionStarted')}
          </AppText>
        </View>

        {showEmptyState && (
          <View style={{ padding: spacing.md, alignItems: 'center' }}>
            <Icon name="quote" size={32} color={theme.colors.textSecondary} />
            <AppText style={{
              color: theme.colors.textSecondary,
              marginTop: spacing.xs,
              textAlign: 'center'
            }}>
              {t('post.noRepliesYet')}
            </AppText>
          </View>
        )}
      </>
    );

    return renderWebWrapper(mainContent);
  }, [isLoadingReplies, replies, mainPostItem, t, theme.colors.border, theme.colors.textPrimary, theme.colors.textSecondary, renderWebWrapper]);

  const renderItem = useCallback(({ item }: { item: any }): React.JSX.Element | null => {
    let content: React.JSX.Element | null = null;

    // Handle specific related posts types
    if (item._type === 'related-header') {
      content = (
        <View style={{ padding: spacing.md, paddingBottom: spacing.sm, marginTop: spacing.lg, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' }}>
          <AppText variant="h3">
            {t('post.relatedPosts')}
          </AppText>
        </View>
      );
    } else if (item._type === 'related-skeleton') {
      content = (
        <View style={{ marginBottom: 0 }}>
          <PostCardSkeleton />
        </View>
      );
    } else if (item._type === 'related-loader') {
      content = (
        <View style={{ padding: spacing.md, alignItems: 'center' }}>
          <Spinner />
        </View>
      );
    } else if (item._type === 'related-end') {
      content = (
        <AppText variant="caption" color={theme.colors.surface} align="center" style={{ paddingVertical: spacing.md }}>
          {t('feed.reachedEnd', "You've reached the end!")}
        </AppText>
      );
    } else if (item._type === 'related-post') {
      content = (
        <View style={{ marginBottom: 0 }}>
          <PostCard
            item={item.item}
            isActive={false}
            showBottomDivider={true}
          />
        </View>
      );
    } else if (item && ('post' in item)) {
      // Normal Reply Item
      content = (
        <View>
          <TopLevelReply
            reply={item}
            postAuthorDid={postData?.author.did}
            onProfilePress={(handle: string) => handleProfilePress(handle)}
            onReplyPress={handleReplyPrefill}
            {...threadState}
          />
        </View>
      );
    }

    if (!content) return null;
    return renderWebWrapper(content);
  }, [
    handleProfilePress,
    isFetchingMoreRelated,
    isLoadingRelated,
    postData?.author.did,
    renderWebWrapper,
    handleReplyPrefill,
    t,
    theme.colors.surface,
    threadState,
  ]);

  const renderFooter = useCallback(() => {
    let content = null;
    if (isLoadingReplies) {
      // Initial loading is handled by main spinner, but if we wanted inline loading...
      content = <View style={{ padding: spacing.md, alignItems: 'center' }}><Spinner /></View>;
    } else {
      content = (
        <View>
          {threadState.isLoadingMore && (
            <View style={{ padding: spacing.md, alignItems: 'center' }}>
              <Spinner />
            </View>
          )}
          {/* Add spacer only if related posts are NOT showing yet to avoid double gap */}
          {!showRelatedPosts && <View style={{ height: spacing.xxl * 2 }} />}
        </View>
      );
    }

    return renderWebWrapper(content);
  }, [isLoadingReplies, renderWebWrapper, showRelatedPosts, threadState.isLoadingMore]);

  const handleEndReached = useCallback(() => {
    const hasMoreReplies = threadState.visibleCount < (replies?.length || 0);
    if (hasMoreReplies) {
      threadState.loadMoreReplies();
      return;
    }
    if (!showRelatedPosts) {
      setShowRelatedPosts(true);
      return;
    }
    if (hasMoreRelated) {
      loadMoreRelated();
    }
  }, [threadState, replies, showRelatedPosts, hasMoreRelated, loadMoreRelated]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
        <Header
          showBackButton
          borderBottom
          title={replies && replies.length > 0 ? `${replies.length} ${t('post.replies')}` : t('post.thread')}
          onBackPress={handleBackPress}
        />
        <FlashList
          ref={listRef as any}
          data={listData}
          renderItem={renderItem}
          keyExtractor={(item: any) => {
            if (item._type) return item.id;
            return item.post?.uri ?? 'reply-unknown';
          }}
          getItemType={(item) => {
            if (item._type) return item._type;
            return 'reply';
          }}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          removeClippedSubviews={Platform.OS !== 'web'}
        />

        {(postData && agent.session) && renderWebWrapper(
          <ReplyInput
            value={replyText}
            onChangeText={setReplyText}
            onSubmit={handleReplySubmit}
          />
        )}

        {showBackToTop && (
          <FAB
            icon="arrow-up"
            onPress={scrollToTop}
            variant="surface"
            style={{
              bottom: spacing.md + spacing.md, // Above reply input
              right: spacing.md,
            }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
