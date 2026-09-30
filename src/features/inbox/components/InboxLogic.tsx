import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';


import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedRecord } from '@atproto/api';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';
import { spacing } from '@/design/tokens/spacing';
import { usePathname, useRouter, useNavigation } from 'expo-router';
import PostCardSkeleton from '@/features/post/components/card/PostCardSkeleton';
import { normalizeFeed } from '@/core/utils/feedLayout';
import { Stack, AppText, InboxStatus, Button } from '@/design/components';
import { DEFAULT_INBOX_PREFERENCES } from '@/features/inbox/hooks/useInboxPreferences';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';
import { DEFAULT_PDS, INBOX_API_URL, getProfilePath } from '@/core/config';
import { useChannelHeads } from '@/features/inbox/hooks/useChannelHeads';
import { InboxStore, activityAuthorDid } from '@/features/inbox/utils/inboxStore';

type SearchFilter = 'top' | 'new' | 'photo' | 'video' | 'link';

interface InboxLogicProps {
    type: 'search' | 'timeline' | 'author' | 'liked' | 'feed' | 'bookmarks' | 'list';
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


// Helpers extraídos para utils (RSS: inboxFormat) — reduz god-component
import { hasImageEmbed, hasExternalEmbed, hasVideoEmbed, hasQuoteEmbed, formatShortTime } from '@/features/inbox/utils/inboxFormat';

type InboxListItem =
    | { _type: 'skeleton'; id: string }
    | {
        _type: 'post';
        id: string;
        postUri: string;
        activityAuthor: any;
        indexedAt: string;
        indexedAtTs: number;
        snippet: string;
        subtitleIcon?: string;
        timeString: string;
        isReply: boolean;
        isRepostOfReply: boolean;
    };

export const InboxLogic = React.forwardRef((props: InboxLogicProps, ref: any) => {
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

    const { agent, api, session, readState, readStateVersion, setReadState, markAllAsRead, markReadForAuthors } = useSession();
    // RSS Social 2-fases: follows + head limit:1 (barato). Timeline scan vira fallback/live.
    const channelRSS = useChannelHeads({ enabled: type === 'timeline' });
    const navigation = useNavigation();
    const [isFocused, setIsFocused] = useState(true);

    useEffect(() => {
        const unsubscribeFocus = navigation.addListener('focus', () => setIsFocused(true));
        const unsubscribeBlur = navigation.addListener('blur', () => setIsFocused(false));
        return () => {
            unsubscribeFocus();
            unsubscribeBlur();
        };
    }, [navigation]);
    const theme = useTheme();
    const { t } = useTranslation();
    const router = useRouter();
    const pathname = usePathname();
    const normalizedPathname = React.useMemo(() => {
        const rawPath = pathname || (Platform.OS === 'web' && typeof window !== 'undefined' && window.location ? window.location.pathname : '');
        const stripped = rawPath.replace(/\/\([^/]+\)/g, '');
        const cleaned = stripped.replace(/^\/+/, '/');
        return cleaned || '/';
    }, [pathname]);
    const activeProfileActor = React.useMemo(() => {
        let match = normalizedPathname.match(/^\/profile\/([^/]+)/);
        if (!match && normalizedPathname.startsWith('/@')) {
            match = normalizedPathname.match(/^\/@([^/]+)/);
        }
        if (!match) return null;
        try {
            return decodeURIComponent(match[1]);
        } catch {
            return match[1];
        }
    }, [normalizedPathname]);
    const activeProfileActorLower = activeProfileActor?.toLowerCase() ?? null;
    const activePostUri = React.useMemo(() => {
        if (!normalizedPathname.startsWith('/post/')) return null;
        const rawPostPath = normalizedPathname.slice('/post/'.length);
        if (!rawPostPath) return null;
        try {
            return decodeURIComponent(rawPostPath);
        } catch {
            return rawPostPath;
        }
    }, [normalizedPathname]);
    const normalizedActivePostUri = React.useMemo(() => {
        if (!activePostUri) return null;
        if (activePostUri.startsWith('at:/') && !activePostUri.startsWith('at://')) {
            return activePostUri.replace(/^at:\//, 'at://');
        }
        return activePostUri;
    }, [activePostUri]);
    const activePostAuthor = React.useMemo(() => {
        if (!normalizedActivePostUri) return null;
        const match = normalizedActivePostUri.match(/^at:\/\/([^/]+)\/app\.bsky\.feed\.post\//);
        return match ? match[1] : null;
    }, [normalizedActivePostUri]);
    const activePostAuthorLower = activePostAuthor?.toLowerCase() ?? null;
    // Single-writer store: TODAS as fontes (scan, BFF, RSS, live) ingerem aqui.
    // Reset SOMENTE em troca de identidade do feed — nunca em "data atualizou".
    const storeRef = useRef<InboxStore>(new InboxStore());
    // DIDs vistos nas páginas de timeline (para reconciliar unfollows).
    const recentAuthorsRef = useRef(new Set<string>());
    const readStateTimestamps = useMemo(() => {
        const channels = new Map<string, number>();
        const global = readState?.globalLastRead ? Date.parse(readState.globalLastRead) : 0;
        const entries = readState?.channels ? Object.entries(readState.channels) : [];
        for (const [did, value] of entries) {
            if (value?.lastRead) {
                const ts = Date.parse(value.lastRead);
                if (!Number.isNaN(ts)) channels.set(did, ts);
            }
        }
        return { global, channels };
    }, [readState, readStateVersion]);
    const INBOX_TARGET_UNIQUE = 40;
    const INBOX_SEEN_AUTHORS_LIMIT = 1500;
    const LIVE_REFRESH_INTERVAL_MS = 60000;
    const isLocalhost = Platform.OS === 'web' && typeof window !== 'undefined' && window.location
        && /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(window.location.hostname);

    React.useImperativeHandle(ref, () => ({
        markAllAsRead: () => {
            markAllAsRead();
        },
        markAllAsReadInFeed: () => {
            const items = storeRef.current.snapshot().map((item) => {
                const isThreadReply = !!item?.reply || !!(item?.post?.record as any)?.reply;
                const isRepost = AppBskyFeedDefs.isReasonRepost(item.reason) && !isThreadReply;
                const activityAuthor = isRepost ? (item.reason as any).by : item.post.author;
                const indexedAt = isRepost ? (item.reason as any).indexedAt : item.post.indexedAt;
                return {
                    did: activityAuthor.did,
                    lastRead: indexedAt,
                    lastReadUri: item.post.uri,
                };
            }).filter((item) => !!item.did && !!item.lastRead && !!item.lastReadUri);

            markReadForAuthors(items);
        }
    }));

    const fetchFeed = useCallback(async ({
        pageParam,
        seenAuthorsOverride,
        preferDirectTimeline,
        singlePageOnly,
    }: {
        pageParam?: string;
        seenAuthorsOverride?: string[] | null;
        preferDirectTimeline?: boolean;
        singlePageOnly?: boolean;
    }) => {
        if (!api) return { feed: [], cursor: undefined };

        // Higher page size to reduce request count and improve long-scroll performance
        const FETCH_LIMIT = pageParam ? 100 : 100;

        try {
            if (type === 'timeline') {
                if (!agent.session) return { feed: [], cursor: undefined };
                const canUseInboxApi = !!INBOX_API_URL && !!session?.accessJwt && !isLocalhost && !preferDirectTimeline;
                if (canUseInboxApi) {
                    try {
                        const seenAuthors = seenAuthorsOverride ?? storeRef.current.dids().slice(-INBOX_SEEN_AUTHORS_LIMIT);
                        const pdsUrl = session?.service ?? (agent as any)?.sessionManager?.pdsUrl?.toString?.() ?? DEFAULT_PDS;
                        const response = await fetch(INBOX_API_URL, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${session?.accessJwt}`,
                            },
                            body: JSON.stringify({
                                cursor: pageParam,
                                seenAuthors,
                                targetUnique: INBOX_TARGET_UNIQUE,
                                pdsUrl,
                                hideReposts: DEFAULT_INBOX_PREFERENCES.hideReposts,
                            }),
                        });

                        if (!response.ok) {
                            throw new Error(`Inbox API error: ${response.status}`);
                        }

                        const data = await response.json();
                        const base = filterFeedItemsForApp(data.feed ?? [], { cacheKey: readStateVersion });
                        const filtered = base.filter((item) => {
                            const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
                            if (DEFAULT_INBOX_PREFERENCES.hideReposts && isRepost) return false;
                            return true;
                        });
                        const feed = normalizeFeed(filtered);
                        return { feed, cursor: data.cursor, caughtUp: !data.cursor };
                    } catch (err) {
                        console.warn('[InboxLogic] Inbox API failed, falling back to direct timeline.', err);
                    }
                }

                if (singlePageOnly) {
                    const res = await agent.getTimeline({
                        limit: FETCH_LIMIT,
                        cursor: pageParam,
                    });
                    if (!res.success) throw new Error('Failed to fetch timeline');

                    const base = filterFeedItemsForApp(res.data.feed, { cacheKey: readStateVersion });
                    const filtered = base.filter((item) => {
                        const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
                        if (DEFAULT_INBOX_PREFERENCES.hideReposts && isRepost) return false;
                        return true;
                    });
                    const feed = normalizeFeed(filtered);
                    return { feed, cursor: res.data.cursor, caughtUp: false };
                }

                let cursor = pageParam;
                let lastCursor: string | undefined;
                const baseKnownAuthors = new Set(storeRef.current.dids());
                const accumulated: AppBskyFeedDefs.FeedViewPost[] = [];
                const newlySeenAuthors = new Set<string>();
                // Teto anti-drift: sem ele, cada "carregar mais" varre cada vez
                // mais fundo no histórico (rate-limit + bateria). 3 páginas bastam;
                // o resto chega via bootstrap RSS + live poll.
                const MAX_SCAN_PAGES = 3;
                let scanned = 0;

                while (scanned < MAX_SCAN_PAGES) {
                    const res = await agent.getTimeline({
                        limit: FETCH_LIMIT,
                        cursor,
                    });
                    if (!res.success) throw new Error('Failed to fetch timeline');
                    scanned += 1;

                    const base = filterFeedItemsForApp(res.data.feed, { cacheKey: readStateVersion });
                    const filtered = base.filter((item) => {
                        const isRepost = AppBskyFeedDefs.isReasonRepost(item?.reason);
                        if (DEFAULT_INBOX_PREFERENCES.hideReposts && isRepost) return false;
                        return true;
                    });

                    accumulated.push(...filtered);
                    for (const item of filtered) {
                        const did = activityAuthorDid(item);
                        if (did && !baseKnownAuthors.has(did)) {
                            newlySeenAuthors.add(did);
                        }
                    }

                    lastCursor = res.data.cursor;
                    if (!res.data.cursor) break;
                    if (newlySeenAuthors.size > 0) break;
                    if (res.data.cursor === cursor) break;
                    cursor = res.data.cursor;
                }

                const feed = normalizeFeed(accumulated);
                // caughtUp: sem cursor = fim do histórico; teto atingido sem
                // autor novo = timeline conhecida — não há mais o que descobrir.
                const caughtUp = !lastCursor || (scanned >= MAX_SCAN_PAGES && newlySeenAuthors.size === 0);
                return { feed, cursor: lastCursor, caughtUp };
            } else if (type === 'feed' && feedUri) {
                const res = await api.app.bsky.feed.getFeed({
                    feed: feedUri,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch custom feed');
                const feed = normalizeFeed(filterFeedItemsForApp(res.data.feed, { cacheKey: readStateVersion }));
                return { feed, cursor: res.data.cursor };
            } else if (type === 'author' && authorDid) {
                let apiFilter = filter;
                if (filter === 'posts' || filter === 'reposts' || filter === 'media') {
                    apiFilter = 'posts_no_replies';
                } else if (filter === 'replies' || filter === 'all') {
                    apiFilter = 'posts_with_replies';
                }

                const res = await agent.getAuthorFeed({
                    actor: authorDid,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                    filter: apiFilter as any,
                });
                if (!res.success) throw new Error('Failed to fetch author feed');
                const rawFeed = res.data.feed;
                const cursor = res.data.cursor;

                // Client-side filtering logic remains here for now as it's UI specific logic
                let feed = rawFeed;

                if (filter === 'reposts') {
                    feed = feed.filter((item: any) => !!item.reason);
                } else if (filter === 'posts') {
                    feed = feed.filter((item: any) => !item.reason && !item.reply);
                } else if (filter === 'replies') {
                    feed = feed.filter((item: any) => !!item.reply && !item.reason);
                } else if (filter === 'media') {
                    feed = feed.filter((item: any) =>
                        !item.reason &&
                        !item.reply &&
                        (hasImageEmbed(item.post.embed) || hasVideoEmbed(item.post.embed))
                    );
                }
                // filter === 'all' implies no client-side filtering, showing everything returned by posts_with_replies

                return { feed: normalizeFeed(filterFeedItemsForApp(feed, { cacheKey: readStateVersion })), cursor };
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
                return { feed: normalizeFeed(filterFeedItemsForApp(feed, { cacheKey: readStateVersion })), cursor: likeRes.data.cursor };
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
                return { feed: normalizeFeed(filterFeedItemsForApp(feed, { cacheKey: readStateVersion })), cursor: res.data.cursor };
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
                return { feed: normalizeFeed(filterFeedItemsForApp(feed, { cacheKey: readStateVersion })), cursor: res.data.cursor };
            } else if (type === 'list' && feedUri) {
                const res = await agent.app.bsky.feed.getListFeed({
                    list: feedUri,
                    limit: FETCH_LIMIT,
                    cursor: pageParam,
                });
                if (!res.success) throw new Error('Failed to fetch list feed');
                const feed = normalizeFeed(filterFeedItemsForApp(res.data.feed, { cacheKey: readStateVersion }));
                return { feed, cursor: res.data.cursor };
            }
        } catch (e) {
            console.error('Feed error:', e);
            throw e;
        }
        return { feed: [], cursor: undefined };
    }, [
        api,
        agent,
        session,
        readStateVersion,
        type,
        feedUri,
        authorDid,
        filter,
        searchQuery,
        searchFilter,
        isLocalhost,
        INBOX_SEEN_AUTHORS_LIMIT,
        INBOX_TARGET_UNIQUE
    ]);

    const queryKey = [
        'feed',
        type,
        authorDid,
        searchQuery,
        searchFilter,
        feedUri,
        agent?.session?.did,
        filter,
        DEFAULT_INBOX_PREFERENCES.hideReplies,
        DEFAULT_INBOX_PREFERENCES.hideQuotePosts,
        DEFAULT_INBOX_PREFERENCES.hideReposts,
    ];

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
        queryKey,
        enabled: type === 'search'
            ? !!searchQuery?.trim() && !!api
            : !!api && (type === 'timeline' || type === 'liked' || type === 'bookmarks' || !!authorDid || ((type === 'feed' || type === 'list') && !!feedUri)),
        initialPageParam: undefined as string | undefined,
        queryFn: fetchFeed,
        // caughtUp (teto de scan / fim de histórico) encerra a paginação:
        // sem isso, cada "carregar mais" varria mais fundo queimando rate-limit.
        getNextPageParam: (lastPage: any) => (lastPage?.caughtUp ? undefined : lastPage?.cursor),
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        staleTime: 60000, // 1 minute
    });

    const [posts, setPosts] = useState<AppBskyFeedDefs.FeedViewPost[]>([]);

    // Identidade do feed: o store SÓ zera aqui (troca de aba/autor/conta).
    // Refetch/pull-refresh/revalidação NUNCA limpam — o merge é idempotente e
    // os heads RSS sobrevivem (antes, refresh apagava canais até re-bootstrap).
    const feedIdentity = `${type}|${authorDid ?? ''}|${feedUri ?? ''}|${filter ?? ''}|${searchQuery ?? ''}|${searchFilter ?? ''}|${agent?.session?.did ?? ''}`;
    const identityRef = useRef(feedIdentity);
    const processedPagesRef = useRef(0);

    const ingestAndCommit = useCallback((items: AppBskyFeedDefs.FeedViewPost[] | undefined | null) => {
        const { changed } = storeRef.current.ingest(items);
        if (changed) setPosts(storeRef.current.snapshot());
        return changed;
    }, []);

    const trackRecentAuthors = useCallback((items: AppBskyFeedDefs.FeedViewPost[] | undefined | null) => {
        if (!items) return;
        for (const item of items) {
            const did = activityAuthorDid(item);
            if (did) recentAuthorsRef.current.add(did);
        }
    }, []);

    const updateAuthorFeedCache = useCallback((authorId: string, item: AppBskyFeedDefs.FeedViewPost) => {
        if (!authorId) return;
        const key = ['feed', 'author', authorId, undefined, undefined, undefined, agent?.session?.did, 'all'];
        queryClient.setQueryData(key, (old: any) => {
            if (!old?.pages?.length) return old;
            const first = old.pages[0];
            const feed = Array.isArray(first?.feed) ? first.feed : [];
            const makeKey = (it: AppBskyFeedDefs.FeedViewPost) => {
                const reason = it?.reason;
                if (AppBskyFeedDefs.isReasonRepost(reason)) {
                    const byDid = (reason as any)?.by?.did ?? 'unknown';
                    const repostAt = (reason as any)?.indexedAt ?? 'unknown';
                    return `${it.post?.uri ?? 'unknown'}::repost::${byDid}::${repostAt}`;
                }
                return it.post?.uri ?? 'unknown';
            };
            const nextKey = makeKey(item);
            if (feed.some((it: AppBskyFeedDefs.FeedViewPost) => makeKey(it) === nextKey)) {
                return old;
            }
            return {
                ...old,
                pages: [
                    { ...first, feed: [item, ...feed] },
                    ...old.pages.slice(1),
                ],
            };
        });
    }, [agent?.session?.did]);

    const applyProfileLiveUpdates = useCallback((items: AppBskyFeedDefs.FeedViewPost[]) => {
        if (!activeProfileActorLower) return;
        for (const item of items) {
            const activityAuthor = AppBskyFeedDefs.isReasonRepost(item.reason)
                ? (item.reason as any).by
                : item.post.author;
            const handleLower = activityAuthor?.handle?.toLowerCase?.() ?? null;
            const didLower = activityAuthor?.did?.toLowerCase?.() ?? null;
            if (
                activeProfileActorLower === handleLower ||
                activeProfileActorLower === didLower
            ) {
                updateAuthorFeedCache(activityAuthor.did, item);
                if (activityAuthor.handle) {
                    updateAuthorFeedCache(activityAuthor.handle, item);
                }
            }
        }
    }, [activeProfileActorLower, updateAuthorFeedCache]);

    const lastIdentityCommittedRef = useRef<string | null>(null);

    useEffect(() => {
        const identityChanged = identityRef.current !== feedIdentity;
        if (identityChanged) {
            identityRef.current = feedIdentity;
            storeRef.current.reset();
            processedPagesRef.current = 0;
            recentAuthorsRef.current = new Set();
            lastIdentityCommittedRef.current = null;
        }

        if (isLoading && !data) {
            setPosts(Array.from({ length: 15 }).map((_, i) => ({
                post: { uri: `skeleton-${i}`, author: { did: `skeleton-${i}`, handle: 'loading' }, record: {}, indexedAt: new Date().toISOString() },
                _isSkeleton: true
            })) as unknown as AppBskyFeedDefs.FeedViewPost[]);
            return;
        }

        if (!data?.pages?.length) {
            // Sem páginas (query desabilitada/erro silencioso): preserva o store
            // (RSS/offline). Só zera se não há nada em lugar nenhum.
            if (storeRef.current.size() === 0) setPosts([]);
            else if (identityChanged || lastIdentityCommittedRef.current !== feedIdentity) {
                lastIdentityCommittedRef.current = feedIdentity;
                setPosts(storeRef.current.snapshot());
            }
            return;
        }

        // Refetch trocou o array de páginas: re-ingere do zero (idempotente).
        if (data.pages.length < processedPagesRef.current) processedPagesRef.current = 0;

        const startIndex = processedPagesRef.current;
        if (startIndex < data.pages.length) {
            for (let pageIndex = startIndex; pageIndex < data.pages.length; pageIndex += 1) {
                const page = data.pages[pageIndex];
                storeRef.current.ingest(page.feed);
                trackRecentAuthors(page.feed);
            }
            processedPagesRef.current = data.pages.length;
            lastIdentityCommittedRef.current = feedIdentity;
            setPosts(storeRef.current.snapshot());
        } else if (identityChanged || lastIdentityCommittedRef.current !== feedIdentity) {
            lastIdentityCommittedRef.current = feedIdentity;
            setPosts(storeRef.current.snapshot());
        }
    }, [feedIdentity, data?.pages, isLoading, trackRecentAuthors]);

    // RSS: heads via follows+limit:1 ingeridos no store (sem scan de timeline).
    // Com bootstrap completo, reconcilia unfollows: evict DIDs fora do
    // bootstrap E fora das páginas recentes de timeline.
    useEffect(() => {
        if (type !== 'timeline') return;
        if (!channelRSS.posts?.length && !channelRSS.bootstrapDone) return;
        let changed = ingestAndCommit(channelRSS.posts as AppBskyFeedDefs.FeedViewPost[]);
        if (channelRSS.bootstrapDone && channelRSS.headsMap) {
            const keep = new Set<string>([
                ...Array.from(channelRSS.headsMap.keys()),
                ...Array.from(recentAuthorsRef.current),
            ]);
            if (storeRef.current.removeExcept(keep)) changed = true;
        }
        if (changed) setPosts(storeRef.current.snapshot());
    }, [channelRSS.posts, channelRSS.bootstrapDone, channelRSS.headsMap, type, ingestAndCommit]);

    // Pre-populate profile and post cache with data from feed
    // This enables instant navigation without loading spinners
    useEffect(() => {
        if (!posts || posts.length === 0) return;

        posts.forEach((item: any) => {
            if (item._isSkeleton) return;

            const post = item.post;
            const isThreadReply = !!item?.reply || !!(item?.post?.record as any)?.reply;
            const isRepost = AppBskyFeedDefs.isReasonRepost(item.reason) && !isThreadReply;
            const activityAuthor = isRepost ? (item.reason as any).by : post.author;

            // Pre-populate profile cache for instant profile rendering (partial data is OK)
            upsertProfileCache(activityAuthor);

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

    const warmProfileCache = useCallback((actor: { handle?: string; did?: string }) => {
        if (!api) return;
        const candidates = [actor.handle, actor.did].filter((value): value is string => !!value);
        candidates.forEach((candidate) => {
            void queryClient.prefetchQuery({
                queryKey: ['profile', candidate],
                queryFn: async () => {
                    const { data } = await api.getProfile({ actor: candidate });
                    upsertProfileCache(data);
                    return data;
                },
                staleTime: 1000 * 60,
            });
        });
    }, [api]);

    // Memoized onPress handler to avoid recreating functions in renderItem
    const handleProfilePress = useCallback((handle: string, did?: string) => {
        warmProfileCache({ handle, did });
        if (onProfilePress) {
            onProfilePress(handle);
            return;
        }
        router.push(getProfilePath(handle) as any);
    }, [onProfilePress, router, warmProfileCache]);

    const handleReadState = useCallback((did: string, indexedAt: string, uri: string) => {
        setReadState(did, indexedAt, uri);
    }, [setReadState]);

    const getFeedItemKey = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
        const reason = item?.reason;
        if (AppBskyFeedDefs.isReasonRepost(reason)) {
            const byDid = (reason as any)?.by?.did ?? 'unknown';
            const repostAt = (reason as any)?.indexedAt ?? 'unknown';
            return `${item.post?.uri ?? 'unknown'}::repost::${byDid}::${repostAt}`;
        }
        return item.post?.uri ?? 'unknown';
    }, []);

    const inboxItems = useMemo<InboxListItem[]>(() => {
        const nowTs = Date.now();
        return posts.map((item, index) => {
            if ((item as any)._isSkeleton) {
                return {
                    _type: 'skeleton',
                    id: `skeleton-${index}`,
                };
            }

            const { post, reason } = item;
            const { author, record } = post;
            const isReply = !!item?.reply || !!(record as any)?.reply;
            const isRepost = AppBskyFeedDefs.isReasonRepost(reason) && !isReply;
            const activityAuthor = isRepost ? (reason as any).by : author;
            const indexedAt = isRepost ? reason.indexedAt : post.indexedAt;
            const indexedAtTs = Date.parse(indexedAt);
            const embed = post.embed;
            const isQuotePost = hasQuoteEmbed(embed);

            let snippet = (record as any).text || '';
            let subtitleIcon: string | undefined;
            if (isQuotePost) {
                subtitleIcon = 'quote';
                if (!snippet) {
                    if (hasImageEmbed(embed)) snippet = t('media.photo');
                    else if (hasVideoEmbed(embed)) snippet = t('media.video');
                    else if (hasExternalEmbed(embed)) snippet = t('media.link');
                    else snippet = t('feed.quoted');
                }
            } else {
                if (hasImageEmbed(embed)) subtitleIcon = 'image';
                if (hasVideoEmbed(embed)) subtitleIcon = 'video';
                if (hasExternalEmbed(embed)) subtitleIcon = 'link';
                if (!snippet) {
                    if (hasImageEmbed(embed)) snippet = t('media.image');
                    else if (hasVideoEmbed(embed)) snippet = t('media.video');
                    else if (hasExternalEmbed(embed)) snippet = t('media.link');
                }
            }

            if (isReply) {
                subtitleIcon = 'reply';
            }
            if (isRepost) {
                subtitleIcon = 'repost';
            }

            return {
                _type: 'post',
                id: getFeedItemKey(item),
                postUri: post.uri,
                activityAuthor,
                indexedAt,
                indexedAtTs,
                snippet,
                subtitleIcon,
                timeString: formatShortTime(indexedAtTs, indexedAt, nowTs),
                isReply,
                isRepostOfReply: isRepost && !!(record as any)?.reply,
            };
        });
    }, [posts, t, getFeedItemKey]);

    const renderItem = useCallback(({ item }: { item: InboxListItem }) => {
        if (item._type === 'skeleton') {
            return <PostCardSkeleton />;
        }

        const isActive = (!!activeProfileActor && (
            item.activityAuthor.did === activeProfileActor ||
            item.activityAuthor.handle?.toLowerCase() === activeProfileActorLower
        )) || (!!normalizedActivePostUri && (
            item.postUri === normalizedActivePostUri ||
            (!!activePostAuthor && (
                item.activityAuthor.did === activePostAuthor ||
                item.activityAuthor.handle?.toLowerCase() === activePostAuthorLower
            ))
        ));

        const isSearch = type === 'search';
        const lastReadTs = !isSearch
            ? (readStateTimestamps.channels.get(item.activityAuthor.did) ?? readStateTimestamps.global)
            : undefined;
        const isUnread = !isSearch && (!lastReadTs || item.indexedAtTs > lastReadTs);

        return (
            <InboxStatus
                profile={item.activityAuthor}
                subtitle={item.snippet}
                subtitleIcon={item.subtitleIcon}
                time={item.timeString}
                isUnread={isUnread}
                isActive={isActive}
                onPress={() => {
                    if (isUnread && !isSearch && !item.isReply && !item.isRepostOfReply) {
                        handleReadState(item.activityAuthor.did, item.indexedAt, item.postUri);
                    }
                    handleProfilePress(item.activityAuthor.handle, item.activityAuthor.did);
                }}
            />
        );
    }, [
        type,
        readStateTimestamps,
        handleProfilePress,
        handleReadState,
        activeProfileActor,
        activeProfileActorLower,
        activePostAuthor,
        activePostAuthorLower,
        normalizedActivePostUri,
    ]);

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
        // Conta nova sem follows: inbox vazio por definição (canal = perfil).
        // CTA para descoberta em vez de "no posts" morto.
        if (
            type === 'timeline' &&
            posts.length === 0 &&
            channelRSS.followsSettled &&
            channelRSS.followsCount === 0
        ) {
            return (
                <Stack flex={1} justify="center" align="center" style={{ minHeight: 200, padding: spacing.lg }} gap="sm">
                    <AppText color={theme.colors.textPrimary} align="center">
                        {t('feed.emptyInboxTitle') || 'Seu inbox está vazio'}
                    </AppText>
                    <AppText variant="caption" color={theme.colors.textSecondary} align="center">
                        {t('feed.emptyInboxHint') || 'Siga canais para receber as atualizações aqui.'}
                    </AppText>
                    <Button
                        label={t('common.search') || 'Buscar canais'}
                        variant="primary"
                        size="sm"
                        onPress={() => router.push('/search?autofocus=true' as any)}
                    />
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
    }, [isLoading, error, type, theme, t, posts.length, channelRSS.followsSettled, channelRSS.followsCount, router]);

    const renderFooter = useCallback(() => {
        if (!isFetchingNextPage) return null;
        return (
            <Stack style={{ padding: spacing.md, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
            </Stack>
        );
    }, [isFetchingNextPage, theme]);

    const lastPrefetchAtRef = useRef(0);
    const prefetchInFlightRef = useRef(false);
    const prefetchedPageRef = useRef<{ feed: AppBskyFeedDefs.FeedViewPost[]; cursor?: string; sourceCursor?: string } | null>(null);
    const liveRefreshInFlightRef = useRef(false);
    const lastLiveRefreshAtRef = useRef(0);

    useEffect(() => {
        prefetchedPageRef.current = null;
        prefetchInFlightRef.current = false;
        lastPrefetchAtRef.current = 0;
        liveRefreshInFlightRef.current = false;
        lastLiveRefreshAtRef.current = 0;
    }, [readStateVersion, type, authorDid, searchQuery, searchFilter, feedUri, filter, agent?.session?.did]);

    useEffect(() => {
        if (type !== 'timeline') return;
        if (!api) return;
        // Web: respeita aba oculta (antes pollava até com a tab em background).
        // Nativo: respeita foco da tela.
        const isWeb = Platform.OS === 'web';
        const allowLiveRefresh = isWeb
            ? typeof document === 'undefined' || document.visibilityState === 'visible'
            : isFocused;
        if (!allowLiveRefresh && !isWeb) return;

        const onVisibility = () => {
            // Força re-avaliação no próximo tick do poll via timestamp reset
            lastLiveRefreshAtRef.current = 0;
        };
        if (isWeb && typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', onVisibility);
        }

        const poll = async () => {
            if (liveRefreshInFlightRef.current) return;
            if (isLoading || isFetchingNextPage) return;
            if (isWeb && typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            const now = Date.now();
            if (now - lastLiveRefreshAtRef.current < LIVE_REFRESH_INTERVAL_MS - 500) return;

            liveRefreshInFlightRef.current = true;
            lastLiveRefreshAtRef.current = now;
            try {
                const nextPage = await fetchFeed({
                    pageParam: undefined,
                    seenAuthorsOverride: [],
                    preferDirectTimeline: true,
                    singlePageOnly: true,
                });
                if (nextPage?.feed?.length) {
                    applyProfileLiveUpdates(nextPage.feed);
                    ingestAndCommit(nextPage.feed);
                    trackRecentAuthors(nextPage.feed);
                }
            } catch (err) {
                console.warn('[InboxLogic] live refresh failed:', err);
            } finally {
                liveRefreshInFlightRef.current = false;
            }
        };

        void poll();
        const intervalId = setInterval(poll, LIVE_REFRESH_INTERVAL_MS);
        return () => {
            clearInterval(intervalId);
            if (isWeb && typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', onVisibility);
            }
        };
    }, [
        type,
        isFocused,
        api,
        isLoading,
        isFetchingNextPage,
        fetchFeed,
        applyProfileLiveUpdates,
        ingestAndCommit,
        trackRecentAuthors,
        LIVE_REFRESH_INTERVAL_MS
    ]);

    const prefetchNextPage = useCallback(async () => {
        if (prefetchInFlightRef.current) return;
        if (prefetchedPageRef.current) return;
        if (!hasNextPage || !data?.pages?.length) return;
        const lastPage = data.pages[data.pages.length - 1];
        const cursor = lastPage?.cursor;
        if (!cursor) return;

        prefetchInFlightRef.current = true;
        try {
            const nextPage = await fetchFeed({ pageParam: cursor });
            prefetchedPageRef.current = { ...nextPage, sourceCursor: cursor };
        } catch (err) {
            console.error('[InboxLogic] prefetch error:', err);
        } finally {
            prefetchInFlightRef.current = false;
        }
    }, [data?.pages, fetchFeed, hasNextPage]);

    const applyPrefetchedPage = useCallback(() => {
        const buffered = prefetchedPageRef.current;
        if (!buffered) return false;
        if (!data?.pages?.length) return false;
        const lastPage = data.pages[data.pages.length - 1];
        if (!lastPage?.cursor || buffered.sourceCursor !== lastPage.cursor) {
            prefetchedPageRef.current = null;
            return false;
        }

        queryClient.setQueryData(queryKey, (old: any) => {
            if (!old?.pages || !old?.pageParams) return old;
            const last = old.pages[old.pages.length - 1];
            if (last?.cursor !== buffered.sourceCursor) return old;
            return {
                ...old,
                pages: [...old.pages, { feed: buffered.feed, cursor: buffered.cursor }],
                pageParams: [...old.pageParams, buffered.sourceCursor],
            };
        });

        prefetchedPageRef.current = null;
        return true;
    }, [data?.pages, queryKey]);

    const handleScroll = useCallback((event: any) => {
        if (!hasNextPage || isFetchingNextPage) return;
        const now = Date.now();
        if (now - lastPrefetchAtRef.current < 3000) return;
        const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent ?? {};
        if (!layoutMeasurement || !contentOffset || !contentSize) return;
        const scrollableHeight = Math.max(1, contentSize.height - layoutMeasurement.height);
        const scrollProgress = contentOffset.y / scrollableHeight;
        // Predictive prefetch: start when user passes ~70% of the scrollable content.
        if (scrollProgress >= 0.7) {
            lastPrefetchAtRef.current = now;
            prefetchNextPage();
        }
    }, [hasNextPage, isFetchingNextPage, prefetchNextPage]);

    // Use FlashList for performance
    // const { FlashList } = require('@shopify/flash-list'); // Removed, using import

    const listExtraData = `${readStateVersion}:${activeProfileActorLower ?? ''}:${normalizedActivePostUri ?? ''}:${activePostAuthorLower ?? ''}`;

        return (
        <FlashList
            data={inboxItems}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            drawDistance={600}
            ListHeaderComponent={ListHeaderComponent}
                ListFooterComponent={renderFooter}
                ListEmptyComponent={renderEmptyComponent}
                refreshControl={
                    <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
                }
            onEndReached={() => {
                if (hasNextPage && !isFetchingNextPage) {
                    const usedPrefetch = applyPrefetchedPage();
                    if (!usedPrefetch) {
                        fetchNextPage();
                    }
                }
            }}
            onEndReachedThreshold={0.4}
            contentContainerStyle={{
                paddingBottom: 100, // Safe bottom padding
                ...contentContainerStyle
            }}
            showsVerticalScrollIndicator={false}
            extraData={listExtraData}
                getItemType={(item) => {
                    return item._type;
                }}
            onScroll={handleScroll}
            scrollEventThrottle={32}
        />
    );
});
