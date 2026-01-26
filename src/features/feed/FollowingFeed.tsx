import React, { useCallback, useState, useRef, useMemo, useEffect } from 'react';
import { View, ActivityIndicator, RefreshControl, StyleSheet, Platform, useWindowDimensions, ScrollView } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';


import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedRecord } from '@atproto/api';
import { useTheme } from '@/design/theme';
import { TouchableRipple } from '@/design/components/buttons';
import { Button } from '@/design/components/buttons';
import { useTranslation } from 'react-i18next';
import { useAuthModal } from '@/core/state/auth-modal';
import { InfiniteScrollTrigger } from '@/core/utils/InfiniteScrollTrigger';
import { spacing } from '@/design/tokens/spacing';
import { useRouter } from 'expo-router';
import { ProfileRow } from '@/features/feed/InboxRow';
import PostCardSkeleton from './PostCardSkeleton';


import { normalizeFeed } from './feedLayout';
import { Stack, AppText } from '@/design/components';
import { DEFAULT_FOLLOWING_FEED_PREFERENCES } from '@/features/feed/hooks/useFollowingFeedPreferences';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';

type SearchFilter = 'top' | 'new' | 'photo' | 'video' | 'link';

interface FeedProps {
    type: 'search' | 'timeline' | 'author' | 'liked' | 'feed' | 'saved' | 'list';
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
    onProfilePress?: (handle: string) => void;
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

const getMediaPreview = (embed: any) => {
    if (!embed) return null;

    const hasImage = (e: any) => AppBskyEmbedImages.isView(e) || (e?.$type === 'app.bsky.embed.images#view');
    const hasVideo = (e: any) => AppBskyEmbedVideo.isView(e) || (e?.$type === 'app.bsky.embed.video#view');
    const hasRecordWithMedia = (e: any) => AppBskyEmbedRecordWithMedia.isView(e) || (e?.$type === 'app.bsky.embed.recordWithMedia#view');

    if (hasImage(embed)) {
        const thumbs = (embed.images ?? []).map((img: any) => img?.thumb || img?.fullsize).filter(Boolean);
        return thumbs.length ? { type: 'images' as const, thumbs } : null;
    }

    if (hasVideo(embed)) {
        return embed.thumbnail ? { type: 'video' as const, thumbs: [embed.thumbnail] } : null;
    }

    if (hasRecordWithMedia(embed)) {
        const media = embed.media;
        if (hasImage(media)) {
            const thumbs = (media.images ?? []).map((img: any) => img?.thumb || img?.fullsize).filter(Boolean);
            return thumbs.length ? { type: 'images' as const, thumbs } : null;
        }
        if (hasVideo(media)) {
            return media.thumbnail ? { type: 'video' as const, thumbs: [media.thumbnail] } : null;
        }
    }

    return null;
};

export const FollowingFeed = React.forwardRef((props: FeedProps, ref: any) => {
    const {
        type,
        authorDid,
        feedUri,
        filter,
        searchQuery,
        searchFilter,
        ListHeaderComponent,
        onReply,
        onQuote,
        contentContainerStyle,
        showFollowButton = true,
        onProfilePress,
    } = props;

    const { agent, api, readState, readStateVersion, setReadState, markAllAsRead } = useSession();
    const theme = useTheme();
    const { t } = useTranslation();
    const router = useRouter();
    const { width } = useWindowDimensions();

    React.useImperativeHandle(ref, () => ({
        markAllAsRead: () => {
            markAllAsRead();
        }
    }));
    const fetchFeed = async ({ pageParam }: { pageParam?: string }) => {
        if (!api) return { feed: [], cursor: undefined };

        // Adaptive limit: initial load gets more, pagination gets less to avoid rate limits
        const FETCH_LIMIT = pageParam ? 15 : 20;

        // Throttle pagination requests
        if (pageParam) {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        try {
            if (type === 'timeline') {
                if (!agent.session) return { feed: [], cursor: undefined };
                const res = await agent.getTimeline({
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch timeline');
                // Following feed: apply global reply filter + user prefs
                const base = filterFeedItemsForApp(res.data.feed);
                const filtered = base.filter((item) => {
                    const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
                    if (DEFAULT_FOLLOWING_FEED_PREFERENCES.hideReposts && isRepost) return false;
                    return true;
                });
                const feed = normalizeFeed(filtered);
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
                    apiFilter = 'posts_with_replies';
                }

                const { feed: rawFeed, cursor } = await feedService.getAuthorFeed({
                    actor: authorDid,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                    // Note: Filter handling might need to be moved to service eventually,
                    // but for now we pass the raw string if the agent supports it or let the service handle it
                });

                // Client-side filtering logic remains here for now as it's UI specific logic
                let feed = rawFeed;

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
                // filter === 'all' implies no client-side filtering, showing everything returned by posts_with_replies

                return { feed: normalizeFeed(filterFeedItemsForApp(feed)), cursor };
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
            } else if (type === 'saved') {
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
            } else if (type === 'list' && feedUri) {
                const res = await agent.app.bsky.feed.getListFeed({
                    list: feedUri,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch list feed');
                const feed = normalizeFeed(filterFeedItemsForApp(res.data.feed));
                return { feed, cursor: res.data.cursor };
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
        queryKey: [
            'feed',
            type,
            authorDid,
            searchQuery,
            searchFilter,
            feedUri,
            agent?.session?.did,
            filter,
            DEFAULT_FOLLOWING_FEED_PREFERENCES.hideReplies,
            DEFAULT_FOLLOWING_FEED_PREFERENCES.hideQuotePosts,
            DEFAULT_FOLLOWING_FEED_PREFERENCES.hideReposts,
        ],
        enabled: type === 'search'
            ? !!searchQuery?.trim() && !!api
            : !!api && (type === 'timeline' || type === 'liked' || type === 'saved' || !!authorDid || ((type === 'feed' || type === 'list') && !!feedUri)),
        initialPageParam: undefined as string | undefined,
        queryFn: fetchFeed,
        getNextPageParam: (lastPage) => lastPage.cursor,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: 60000, // 1 minute
    });

    const posts = useMemo(() => {
        if (isLoading && !data) {
            // Return skeletons
            return Array.from({ length: 15 }).map((_, i) => ({
                post: { uri: `skeleton-${i}`, author: { did: `skeleton-${i}`, handle: 'loading' }, record: {}, indexedAt: new Date().toISOString() },
                _isSkeleton: true
            })) as unknown as AppBskyFeedDefs.FeedViewPost[];
        }

        const allPosts = data?.pages.flatMap(page => page.feed) || [];

        // Following feed should reflect the latest activity per author (posts or reposts).
        const latestByAuthor = new Map<string, AppBskyFeedDefs.FeedViewPost>();

        const getEffectiveTime = (item: AppBskyFeedDefs.FeedViewPost) => {
            if (AppBskyFeedDefs.isReasonRepost(item.reason)) {
                return new Date((item.reason as any).indexedAt).getTime();
            }
            return new Date(item.post.indexedAt).getTime();
        };

        for (const item of allPosts) {
            const isThreadReply = !!item?.reply || !!(item?.post?.record as any)?.reply;
            const isRepost = AppBskyFeedDefs.isReasonRepost(item.reason) && !isThreadReply;
            const activityAuthorDid = isRepost ? (item.reason as any).by.did : item.post.author.did;
            const current = latestByAuthor.get(activityAuthorDid);
            if (!current) {
                latestByAuthor.set(activityAuthorDid, item);
                continue;
            }
            const currentTime = getEffectiveTime(current);
            const nextTime = getEffectiveTime(item);
            if (nextTime > currentTime) {
                latestByAuthor.set(activityAuthorDid, item);
            }
        }

        return Array.from(latestByAuthor.values()).sort(
            (a, b) => getEffectiveTime(b) - getEffectiveTime(a)
        );
    }, [data?.pages, isLoading]);

    // Pre-populate profile and post cache with data from feed
    // This enables instant navigation without loading spinners
    // Pre-populate post cache with data from feed
    // Profile caching disabled to prevent missing follower counts
    useEffect(() => {
        if (!posts || posts.length === 0) return;

        posts.forEach((item: any) => {
            if (item._isSkeleton) return;

            const post = item.post;

            // Pre-populate post cache for instant post viewing
            if (post?.uri) {
                queryClient.setQueryData(['post', post.uri], (existing: any) => {
                    // Only set if we don't have more complete data already
                    if (existing) return existing;
                    return post;
                });
            }
        });
    }, [posts]);

    const [activePostUri, setActivePostUri] = useState<string | null>(null);

    // Viewability Config
    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 60,
        minimumViewTime: 200,
    }).current;

    const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: any[] }) => {
        if (viewableItems.length > 0) {
            const firstViewable = viewableItems.find(v => v.isViewable);
            if (firstViewable?.item?.post?.uri) {
                setActivePostUri(firstViewable.item.post.uri);
            }
        }
    }).current;

    // Memoized onPress handler to avoid recreating functions in renderItem
    const handleProfilePress = useCallback((handle: string) => {
        console.log('[FollowingFeed] Navigating to:', handle);
        if (onProfilePress) {
            onProfilePress(handle);
        } else {
            console.log('[FollowingFeed] Pushing route:', `/profile/${handle}`);
            router.push(`/profile/${handle}`);
        }
    }, [onProfilePress, router]);

    const handleReadState = useCallback((did: string, indexedAt: string, uri: string) => {
        setReadState(did, indexedAt, uri);
    }, [setReadState]);

    const renderItem = useCallback(({ item }: { item: AppBskyFeedDefs.FeedViewPost }) => {
        // Flattened render, no masonry wrappers
        if ((item as any)._isSkeleton) {
            return <PostCardSkeleton />;
        }

        const { post, reason } = item;
        const { author, record } = post;
        const isThreadReply = !!item?.reply || !!(record as any)?.reply;
        const isRepost = AppBskyFeedDefs.isReasonRepost(reason) && !isThreadReply;
        const activityAuthor = isRepost ? (reason as any).by : author;
        const indexedAt = isRepost ? reason.indexedAt : post.indexedAt;

        // Optimized time calculation (simple heuristic first)
        const date = new Date(indexedAt);
        const now = Date.now();
        const diff = (now - date.getTime()) / 1000;

        let timeString;
        if (diff < 60) timeString = 'Now';
        else if (diff < 3600) timeString = `${(diff / 60) | 0}m`;
        else if (diff < 86400) timeString = `${(diff / 3600) | 0}h`;
        else if (diff < 604800) timeString = `${(diff / 86400) | 0}d`;
        else timeString = date.toLocaleDateString();

        const { embed } = post;
        const isQuotePost = hasQuoteEmbed(embed);
        const mediaPreview = getMediaPreview(embed);

        // Generate snippet
        let snippet = (record as any).text || '';
        let icon: string | undefined;

        if (isQuotePost) {
            icon = 'quote';
            if (!snippet) {
                if (hasImageEmbed(embed)) snippet = t('media.photo', 'Photo');
                else if (hasVideoEmbed(embed)) snippet = t('media.video', 'Video');
                else if (hasExternalEmbed(embed)) snippet = t('media.link', 'Link');
                else snippet = t('feed.quoted', 'Quoted');
            }
        } else {
            if (hasImageEmbed(embed)) icon = 'image';
            if (hasVideoEmbed(embed)) icon = 'video';
            if (hasExternalEmbed(embed)) icon = 'link';

            if (!snippet) {
                if (hasImageEmbed(embed)) snippet = t('media.image', 'Sent an image');
                else if (hasVideoEmbed(embed)) snippet = t('media.video', 'Sent a video');
                else if (hasExternalEmbed(embed)) snippet = t('media.link', 'Shared a link');
            }
        }

        const isReply = (record as any).reply;
        if (isReply) {
            icon = 'reply';
        }

        if (isRepost) {
            icon = 'repost';
        }
        const isRepostOfReply = isRepost && !!(record as any)?.reply;

        // Correct V2 Accessor
        const isSearch = type === 'search';
        const lastRead = !isSearch ? (readState.channels?.[activityAuthor.did]?.lastRead || readState.globalLastRead) : undefined;
        // Compare timestamps as numbers to avoid object creation
        const isUnread = !isSearch && (!lastRead || date.getTime() > new Date(lastRead).getTime());

        return (
            <ProfileRow
                profile={activityAuthor}
                subtitle={snippet}
                subtitleIcon={icon}
                time={timeString}
                isUnread={isUnread}
                mediaPreview={mediaPreview}
                onPress={() => {
                    if (isUnread && !isSearch && !isReply && !isRepostOfReply) {
                        handleReadState(activityAuthor.did, indexedAt, post.uri);
                    }
                    handleProfilePress(activityAuthor.handle);
                }}
            />
        );
    }, [type, readState, t, handleProfilePress, handleReadState]);

    const renderEmptyComponent = useCallback(() => {
        if (isLoading) return null;
        if (error) {
            return (
                <Stack flex={1} justify="center" align="center" style={{ minHeight: 200, padding: spacing.lg }}>
                    <AppText color={theme.colors.error} align="center">{t('common.errorLoading', 'Error loading feed')}</AppText>
                    <AppText variant="caption" color={theme.colors.surface} align="center">{(error as Error).message}</AppText>
                </Stack>
            );
        }
        return (
            <Stack flex={1} justify="center" align="center" style={{ minHeight: 200, padding: spacing.lg }}>
                <AppText color={theme.colors.surface} align="center">
                    {type === 'search' ? t('search.noResults', 'No results found') : t('feed.noPosts', 'No posts yet')}
                </AppText>
            </Stack>
        );
    }, [isLoading, error, type, theme, t]);

    const renderFooter = useCallback(() => {
        if (!isFetchingNextPage) return null;
        return (
            <Stack style={{ padding: spacing.md, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
            </Stack>
        );
    }, [isFetchingNextPage, theme]);

    const getFeedItemKey = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
        const reason = item?.reason;
        if (AppBskyFeedDefs.isReasonRepost(reason)) {
            const byDid = (reason as any)?.by?.did ?? 'unknown';
            const repostAt = (reason as any)?.indexedAt ?? 'unknown';
            return `${item.post?.uri ?? 'unknown'}::repost::${byDid}::${repostAt}`;
        }
        return item.post?.uri ?? 'unknown';
    }, []);

    // Use FlashList for performance
    // const { FlashList } = require('@shopify/flash-list'); // Removed, using import

    return (
        <FlashList
            data={posts}
            keyExtractor={getFeedItemKey}
            renderItem={renderItem}
            estimatedItemSize={110} // ProfileRow height average with media previews
            ListHeaderComponent={ListHeaderComponent}
            ListFooterComponent={renderFooter}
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
                paddingBottom: 100, // Safe bottom padding
                ...contentContainerStyle
            }}
            showsVerticalScrollIndicator={false}
            extraData={readStateVersion}
            getItemType={(item) => {
                if (item._isSkeleton) return 'skeleton';
                return 'post';
            }}
        />
    );
});

