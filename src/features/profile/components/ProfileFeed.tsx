import React, { useCallback, useState, useRef, useMemo, useEffect } from 'react';
import { View, ActivityIndicator, RefreshControl, StyleSheet, Platform, useWindowDimensions, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';


import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedRecord } from '@atproto/api';
import { useTheme } from '@/design/theme';
import { TouchableRipple } from '@/design/components/buttons';
import { Button } from '@/design/components/buttons';
import { useTranslation } from 'react-i18next';
import { useAuthModal } from '@/core/state/auth-modal';
import { InfiniteScrollTrigger } from '@/core/utils/InfiniteScrollTrigger';
import { spacing } from '@/design/tokens/spacing';
import { useRouter } from 'expo-router';
import PostCardSkeleton from '@/features/post/components/card/PostCardSkeleton';
import PostCard from '@/features/post/components/card/PostCard';
import { useReadTracking } from '../hooks/useReadTracking';
import { extractPostId, getPostPath } from '@/core/config';
import { normalizeFeed } from '@/core/utils/feedLayout';
import { Stack, AppText, InboxStatus } from '@/design/components';
import { formatTimelineMarker, isSameDay } from '@/core/utils/format';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';

type SearchFilter = 'top' | 'new' | 'photo' | 'video' | 'link';

interface FeedProps {
    type: 'search' | 'timeline' | 'author' | 'liked' | 'feed' | 'bookmarks';
    feedUri?: string; // For custom feeds
    author?: string; // For author feeds
    filter?: string; // For author feeds
    authorDid?: string;
    searchQuery?: string;
    searchFilter?: SearchFilter;
    ListHeaderComponent?: React.ReactElement;
    onReply?: (item: AppBskyFeedDefs.FeedViewPost) => void;
    onQuote?: (item: AppBskyFeedDefs.FeedViewPost) => void;
    contentContainerStyle?: any;
    showFollowButton?: boolean;
    variant?: 'card' | 'row';
    onScroll?: (event: any) => void;
}


// Helper functions for embed detection
const hasImageEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedImages.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedImages.isView((embed as any).media);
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

const hasQuoteEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedRecord.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) return true;
    return false;
};

const formatShortTime = (indexedAt: string, nowTs: number): string => {
    const ts = Date.parse(indexedAt);
    if (!Number.isFinite(ts)) return new Date(indexedAt).toLocaleDateString();
    const diff = (nowTs - ts) / 1000;
    if (diff < 60) return 'Now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
    return new Date(ts).toLocaleDateString();
};

export interface ProfileFeedRef {
    scrollToOffset: (options: { offset: number; animated?: boolean }) => void;
}

type ProfileFeedItem =
    | { _type: 'marker'; id: string; date: string }
    | { _type: 'skeleton'; id: string }
    | {
        _type: 'post';
        id: string;
        item: AppBskyFeedDefs.FeedViewPost;
        showDivider: boolean;
        subtitle: string;
        subtitleIcon?: string;
        timeString: string;
    };

export function ProfileFeed({
    type,
    authorDid,
    searchQuery,
    searchFilter = 'top',
    ListHeaderComponent,
    onReply,
    onQuote,
    contentContainerStyle,
    showFollowButton = true,
    feedUri,
    filter,
    variant = 'card',
    onScroll,
    feedRef, // Custom prop for ref
}: FeedProps & { feedRef?: React.RefObject<ProfileFeedRef | null> }) {
    const { listRef, onViewableItemsChanged: onReadViewableItemsChanged } = useReadTracking(type === 'author' ? authorDid ?? null : null);

    // Expose method via custom ref prop
    React.useImperativeHandle(feedRef, () => ({
        scrollToOffset: (options) => {
            listRef.current?.scrollToOffset(options);
        }
    }));

    const { agent, api } = useSession();
    const theme = useTheme();
    const { t } = useTranslation();
    const router = useRouter();
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const fetchFeed = async ({ pageParam }: { pageParam?: string }) => {
        if (!api) return { feed: [], cursor: undefined };
        const FETCH_LIMIT = 50;

        try {
            if (type === 'timeline') {
                if (!agent.session) return { feed: [], cursor: undefined };
                const res = await agent.getTimeline({
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch timeline');
                const feed = normalizeFeed(filterFeedItemsForApp(res.data.feed));
                return { feed, cursor: res.data.cursor };
            } else if (type === 'feed' && feedUri) {
                const res = await api.app.bsky.feed.getFeed({
                    feed: feedUri,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch custom feed');
                const feed = normalizeFeed(filterFeedItemsForApp(res.data.feed));
                return { feed, cursor: res.data.cursor };
            } else if (type === 'author' && authorDid) {
                let apiFilter = filter;
                if (filter === 'posts' || filter === 'reposts' || filter === 'media') {
                    apiFilter = 'posts_no_replies';
                } else if (filter === 'replies' || filter === 'all') {
                    apiFilter = 'posts_no_replies';
                }

                const res = await api.getAuthorFeed({
                    actor: authorDid,
                    limit: pageParam ? FETCH_LIMIT : 20,
                    cursor: pageParam,
                    filter: apiFilter as any,
                });

                if (!res.success) throw new Error('Failed to fetch author feed');
                let feed = res.data.feed;

                if (filter === 'reposts') {
                    feed = feed.filter(item => !!item.reason);
                } else if (filter === 'posts') {
                    feed = feed.filter(item => !item.reason && !item.reply);
                } else if (filter === 'replies') {
                    feed = feed.filter(item => !!item.reply && !item.reason);
                } else if (filter === 'media') {
                    feed = feed.filter(item =>
                        !item.reason &&
                        !item.reply &&
                        (hasImageEmbed(item.post.embed) || hasVideoEmbed(item.post.embed))
                    );
                }

                return { feed: normalizeFeed(filterFeedItemsForApp(feed)), cursor: res.data.cursor };
            } else if (type === 'liked') {
                if (!agent.session) return { feed: [], cursor: undefined };
                const likeRes = await agent.com.atproto.repo.listRecords({
                    repo: agent.session.did,
                    collection: 'app.bsky.feed.like',
                    limit: 100,
                    cursor: pageParam,
                });

                const uris = likeRes.data.records.map((rec) => (rec.value as any).subject.uri).slice(0, 25);
                if (uris.length === 0) {
                    return { feed: [], cursor: likeRes.data.cursor };
                }
                const postsRes = await agent.app.bsky.feed.getPosts({ uris });
                const feed: AppBskyFeedDefs.FeedViewPost[] = postsRes.data.posts.map((post) => ({
                    post,
                }));
                return { feed: normalizeFeed(filterFeedItemsForApp(feed)), cursor: likeRes.data.cursor };
            } else if (type === 'search' && searchQuery) {
                if (!agent.session) return { feed: [], cursor: undefined };
                const params: any = {
                    q: searchQuery,
                    limit: 100
                };
                if (pageParam) params.cursor = pageParam;
                if (searchFilter === 'new') params.sort = 'latest';
                if (searchFilter === 'top') params.sort = 'top';

                const res = await (api.app.bsky.feed.searchPosts as any)(params);
                let posts: AppBskyFeedDefs.PostView[] =
                    (res.data as any).posts ??
                    ((res.data as any).feed ? (res.data as any).feed.map((f: any) => f.post) : []);

                if (searchFilter === 'photo') {
                    posts = posts.filter((p) => hasImageEmbed(p.embed));
                } else if (searchFilter === 'video') {
                    posts = posts.filter((p) => hasVideoEmbed(p.embed));
                } else if (searchFilter === 'link') {
                    posts = posts.filter((p) => hasExternalEmbed(p.embed));
                }
                const feed: AppBskyFeedDefs.FeedViewPost[] = posts.map((post) => ({
                    post,
                }));
                return { feed: normalizeFeed(filterFeedItemsForApp(feed)), cursor: res.data.cursor };
            } else if (type === 'bookmarks') {
                if (!agent.session) return { feed: [], cursor: undefined };
                const res = await agent.app.bsky.bookmark.getBookmarks({
                    cursor: pageParam,
                    limit: FETCH_LIMIT,
                });
                if (!res.success) throw new Error('Failed to fetch bookmarks');
                const feed: AppBskyFeedDefs.FeedViewPost[] = res.data.bookmarks.map((b: any) => ({
                    post: b.item,
                }));
                return { feed: normalizeFeed(filterFeedItemsForApp(feed)), cursor: res.data.cursor };
            }
        } catch (e) {
            console.error('Feed error:', e);
            throw e;
        }
        return { feed: [], cursor: undefined };
    };

    const {
        data,
        isLoading,
        isFetchingNextPage,
        fetchNextPage,
        hasNextPage,
        refetch,
        isRefetching,
        error
    } = useInfiniteQuery({
        queryKey: ['feed', type, authorDid, searchQuery, searchFilter, feedUri, agent?.session?.did, filter],
        enabled: type === 'search'
            ? !!searchQuery?.trim() && !!api
            : !!api && (type === 'timeline' || type === 'liked' || type === 'bookmarks' || !!authorDid || (type === 'feed' && !!feedUri)),
        initialPageParam: undefined as string | undefined,
        queryFn: fetchFeed,
        getNextPageParam: (lastPage) => lastPage.cursor,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    const posts = useMemo(() => {
        if (isLoading && !data) {
            // Return skeletons
            return Array.from({ length: 6 }).map((_, i) => ({
                _type: 'skeleton',
                id: `skeleton-${i}`,
            })) as ProfileFeedItem[];
        }

        const rawPosts = data?.pages.flatMap(page => page.feed) || [];
        const processed: ProfileFeedItem[] = [];
        const nowTs = Date.now();

        // Helper to get correct date (repost date vs post date)
        const getEffectiveDate = (item: any) => {
            if (item.reason && AppBskyFeedDefs.isReasonRepost(item.reason)) {
                return item.reason.indexedAt;
            }
            return item.post.indexedAt;
        };

        for (let i = 0; i < rawPosts.length; i++) {
            const currentItem = rawPosts[i];
            const currentEffectiveDate = getEffectiveDate(currentItem);

            let shouldInsert = false;

            if (i === 0) {
                shouldInsert = true;
            } else {
                const prevItem = rawPosts[i - 1];
                const prevEffectiveDate = getEffectiveDate(prevItem);

                // Only insert marker if the Day changes.
                if (!isSameDay(currentEffectiveDate, prevEffectiveDate)) {
                    shouldInsert = true;
                }
            }

            if (shouldInsert && variant !== 'row') {
                processed.push({
                    _type: 'marker',
                    date: currentEffectiveDate,
                    id: `marker-${currentItem.post.uri}-${i}`
                });
            }

            // Logic for Bottom Divider
            // Show if it's NOT the last item in the list
            // AND the NEXT item is NOT a marker (meaning next item is a post on the same day)
            // If next item triggers a marker, we don't show divider.
            let showDivider = true;
            if (i === rawPosts.length - 1) {
                showDivider = false; // Last item overall
            } else {
                const nextItem = rawPosts[i + 1];
                const nextEffectiveDate = getEffectiveDate(nextItem);
                if (!isSameDay(currentEffectiveDate, nextEffectiveDate)) {
                    showDivider = false; // Next item is different day -> Marker will appear (or end of list)
                }
            }

            // Modify the item to pass the prop?
            // Since we can't easily mutate the immutable FeedViewPost, let's wrap or decorate it.
            // Actually `processed` array elements are passed to renderItem.
            // We can extend the object.

            const effectiveKey = AppBskyFeedDefs.isReasonRepost(currentItem.reason)
                ? `${currentItem.post.uri}::${currentItem.reason.indexedAt}`
                : currentItem.post.uri;

            const { post, reason } = currentItem;
            const { record, indexedAt } = post;
            let snippet = (record as any).text || '';
            let subtitleIcon: string | undefined;
            const { embed } = post;

            if (hasQuoteEmbed(embed)) {
                subtitleIcon = 'quote';
            }
            if (hasImageEmbed(embed)) subtitleIcon = 'image';
            if (hasVideoEmbed(embed)) subtitleIcon = 'video';
            if (hasExternalEmbed(embed)) subtitleIcon = 'link';

            if (!snippet) {
                if (hasQuoteEmbed(embed)) snippet = t('feed.quoted');
                else if (hasImageEmbed(embed)) snippet = t('media.image');
                else if (hasVideoEmbed(embed)) snippet = t('media.video');
                else if (hasExternalEmbed(embed)) snippet = t('media.link');
            }

            const isRepost = AppBskyFeedDefs.isReasonRepost(reason);
            if (isRepost) {
                if (hasQuoteEmbed(embed)) {
                    snippet = `${t('feed.reposted')}: ${t('feed.quoted')}`;
                } else {
                    snippet = `${t('feed.reposted')}: ${snippet}`;
                }
            } else if (hasQuoteEmbed(embed)) {
                snippet = `${t('feed.quoted')}: ${snippet}`;
            }

            processed.push({
                _type: 'post',
                id: effectiveKey,
                item: currentItem,
                showDivider,
                subtitle: snippet,
                subtitleIcon,
                timeString: formatShortTime(indexedAt, nowTs),
            });
        }

        return processed;
    }, [data?.pages, isLoading, variant, t]);

    // Pre-populate profile and post cache with data from feed
    // This enables instant navigation without loading spinners
    useEffect(() => {
        if (!data?.pages) return;

        data.pages.forEach(page => {
            page.feed.forEach((item: any) => {
                const post = item.post;
                const author = post?.author;

                // Pre-populate profile cache
                upsertProfileCache(author);

                // Pre-populate post cache for instant post viewing
                if (post?.uri) {
                    queryClient.setQueryData(['post', post.uri], (existing: any) => {
                        if (existing) return existing;
                        return post;
                    });
                }
            });
        });
    }, [data?.pages]);

    const [activePostUri, setActivePostUri] = useState<string | null>(null);
    const activePostUriRef = useRef<string | null>(null);
    activePostUriRef.current = activePostUri;

    // Viewability Config for active post tracking (optional, kept for video autoplay etc)
    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 60,
        minimumViewTime: 200,
    }).current;

    const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: any[] }) => {
        if (viewableItems.length > 0) {
            const firstViewable = viewableItems.find(v => v.isViewable && v.item?._type === 'post');
            const uri = firstViewable?.item?.item?.post?.uri;
            if (uri) setActivePostUri(uri);
        }
        onReadViewableItemsChanged({ viewableItems });
    }).current;

    const handleReply = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
        onReply?.(item);
    }, [onReply]);

    const handleQuote = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
        onQuote?.(item);
    }, [onQuote]);

    const renderItem = useCallback(({ item }: { item: ProfileFeedItem }) => {
        // Flattened render, no masonry wrappers
        if (item._type === 'skeleton') {
            return <PostCardSkeleton />;
        }

        if (item._type === 'marker') {
            // Discord-style Date Divider
            const isDesktop = width > 768;
            return (
                <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: spacing.md,
                    paddingHorizontal: spacing.sm,
                    width: '100%',
                    maxWidth: isDesktop ? 600 : undefined,
                    alignSelf: 'center',
                }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border || '#333' }} />
                    <AppText variant="label" style={{ marginHorizontal: spacing.sm, color: theme.colors.textSecondary }}>
                        {new Date(item.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                    </AppText>
                    <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border || '#333' }} />
                </View>
            );
        }
        const feedItem = item.item;
        const { post } = feedItem;
        const { author, embed } = post;

        if (variant === 'row') {
            return (
                <InboxStatus
                    profile={author}
                    subtitle={item.subtitle}
                    subtitleIcon={item.subtitleIcon}
                    time={item.timeString}
                    onPress={() => {
                        const postId = extractPostId(post.uri);
                        const handle = post.author?.handle;
                        if (handle && postId) {
                            let path = getPostPath(handle, postId);
                            if (type === 'author') {
                                path = `${path}?fromProfile=${encodeURIComponent(handle)}`;
                            }
                            router.push(path as any);
                            return;
                        }
                        router.push(`/post/${encodeURIComponent(post.uri)}` as any);
                    }}
                    embed={embed}
                />
            );
        }

        return (
            <PostCard
                item={feedItem}
                isActive={activePostUriRef.current === post.uri}
                onPost={() => {
                    // Handle post interaction if needed, often internal to PostCard or passed down
                }}
                style={{ marginBottom: 0 }}
                showBottomDivider={item.showDivider}
            />
        );
    }, [router, theme, variant, width, type]);

    const renderEmptyComponent = useCallback(() => {
        if (isLoading) return null;
        if (error) {
            return (
                <Stack flex={1} justify="center" align="center" style={{ minHeight: 200, padding: spacing.lg }}>
                    <AppText color={theme.colors.error} align="center">{t('common.errorLoading')}</AppText>
                    <AppText variant="caption" color={theme.colors.surface} align="center">{(error as Error).message}</AppText>
                </Stack>
            );
        }
        return (
            <Stack flex={1} justify="center" align="center" style={{ minHeight: 200, padding: spacing.lg }}>
                <AppText color={theme.colors.surface} align="center">
                    {type === 'search' ? t('search.noResults') : t('feed.noPosts')}
                </AppText>
            </Stack>
        );
    }, [isLoading, error, type, theme, t]);

    // Use FlashList for performance
    // const { FlashList } = require('@shopify/flash-list'); // Removed, using import

    return (
        <FlashList
            ref={listRef}
            data={posts}
            keyExtractor={(item: ProfileFeedItem) => item.id}
            renderItem={renderItem}
            drawDistance={600}
            ListHeaderComponent={ListHeaderComponent}
            ListEmptyComponent={renderEmptyComponent}
            refreshControl={
                <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
            }
            onEndReached={() => {
                if (hasNextPage && !isFetchingNextPage) {
                    fetchNextPage();
                }
            }}
            onEndReachedThreshold={0.5}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            contentContainerStyle={{
                paddingBottom: insets.bottom + 100, // Safe bottom padding
                ...contentContainerStyle
            }}
            extraData={activePostUri}
            onScroll={onScroll}
            scrollEventThrottle={16}
            getItemType={(item) => {
                if (item._type === 'marker') return 'marker';
                if (item._type === 'skeleton') return 'skeleton';
                return 'post';
            }}
        />
    );
}
