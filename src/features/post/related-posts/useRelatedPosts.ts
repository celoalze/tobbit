import { useMemo, useCallback } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import {
    AppBskyFeedDefs,
    AppBskyEmbedExternal,
    AppBskyEmbedImages,
    AppBskyEmbedRecordWithMedia,
    AppBskyEmbedRecord,
    AppBskyEmbedVideo
} from '@atproto/api';
import { extractKeywords, extractHashtags } from '@/core/utils/keyword-extraction';

interface UseRelatedPostsProps {
    post: AppBskyFeedDefs.PostView | undefined;
    enabled?: boolean;
}

// Type definitions for scoring system
type ScoredPost = {
    item: AppBskyFeedDefs.FeedViewPost;
    score: number;
};

type SearchContext = {
    keywords: string[];
    hashtags: string[];
    authorDid: string;
    langs: string[];
};

// Extract alt text from images
const extractAltText = (embed: any): string => {
    if (!embed) return '';

    if (AppBskyEmbedImages.isView(embed)) {
        return embed.images.map((img: any) => img.alt || '').join(' ');
    }
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return extractAltText((embed as any).media);
    }
    return '';
};

// Shuffle array (Fisher-Yates) - now used only for tail randomization
const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

// Diversify results - avoid consecutive posts from same author (max 2 consecutive)
const diversifyResults = (posts: AppBskyFeedDefs.FeedViewPost[]): AppBskyFeedDefs.FeedViewPost[] => {
    if (posts.length <= 2) return posts;

    const result: AppBskyFeedDefs.FeedViewPost[] = [];
    const remaining = [...posts];

    while (remaining.length > 0) {
        // Check if last 2 posts are from the same author
        const lastAuthor = result.length > 0 ? result[result.length - 1].post.author.did : null;
        const secondLastAuthor = result.length > 1 ? result[result.length - 2].post.author.did : null;
        const shouldAvoidSameAuthor = lastAuthor && lastAuthor === secondLastAuthor;

        if (shouldAvoidSameAuthor) {
            const differentAuthorIndex = remaining.findIndex(p => p.post.author.did !== lastAuthor);
            if (differentAuthorIndex !== -1) {
                result.push(remaining.splice(differentAuthorIndex, 1)[0]);
            } else {
                result.push(remaining.shift()!);
            }
        } else {
            result.push(remaining.shift()!);
        }
    }

    return result;
};

// Helper to filter out quotes, replies, and reposts
const isOriginalPost = (item: AppBskyFeedDefs.FeedViewPost): boolean => {
    const { post, reason } = item;
    const record = post.record as any;

    // 1. Filter out Reposts
    if (reason) return false;

    // 2. Filter out Replies
    if (record.reply) return false;

    // 3. Filter out Quotes
    if (post.embed) {
        if (AppBskyEmbedRecord.isView(post.embed)) return false;
        if (AppBskyEmbedRecordWithMedia.isView(post.embed)) return false;
        // 4. Filter out external link previews and any other embeds that are not image/video
        if (AppBskyEmbedExternal.isView(post.embed)) return false;
        if (!AppBskyEmbedImages.isView(post.embed) && !AppBskyEmbedVideo.isView(post.embed)) return false;
    }

    return true;
};

/**
 * Score a post based on multiple relevance signals
 * Higher score = more relevant to the original post
 */
const scorePost = (
    item: AppBskyFeedDefs.FeedViewPost,
    context: SearchContext,
    authorSeen: Map<string, number>
): number => {
    let score = 0;
    const record = item.post.record as any;
    const text = record?.text?.toLowerCase() ?? '';
    const did = item.post.author.did;

    // 1. Keyword match (+10 each - HIGHEST priority, actual content matching)
    context.keywords.forEach(k => {
        if (text.includes(k.toLowerCase())) score += 10;
    });

    // 2. Same author (+5) - posts from the same author are likely related
    if (did === context.authorDid) {
        score += 5;
    }

    // 3. Hashtag match (+3 each - REDUCED, hashtags can be spammy)
    context.hashtags.forEach(h => {
        if (text.includes(h.toLowerCase())) score += 3;
    });

    // 4. Language match (+3) / mismatch penalty (-2)
    const postLangs = record?.langs as string[] | undefined;
    const normalizedContextLangs = context.langs.map(l => l.split('-')[0]);
    const normalizedPostLangs = postLangs?.map(l => l.split('-')[0]) ?? [];

    if (normalizedContextLangs.length > 0 && normalizedPostLangs.length > 0) {
        const hasLangMatch = normalizedPostLangs.some(l => normalizedContextLangs.includes(l));
        if (hasLangMatch) {
            score += 3; // Bonus for same language
        } else {
            score -= 2; // Penalty for different language (reduces cross-language noise)
        }
    }

    // 5. Media bonus (+0.5)
    if (item.post.embed) {
        score += 0.5;
    }

    // 6. Spam penalty - penalize posts with excessive hashtags, mentions, or emojis
    const hashtagCount = (text.match(/#[\w\u00C0-\u017F]+/g) ?? []).length;
    const mentionCount = (text.match(/@[\w.-]+/g) ?? []).length;
    const emojiCount = (text.match(/(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])/g) ?? []).length;

    // Thresholds: normal posts rarely have >5 hashtags, >5 mentions, or >8 emojis
    if (hashtagCount > 5) {
        score -= (hashtagCount - 5) * 2; // -2 per excess hashtag
    }
    if (mentionCount > 5) {
        score -= (mentionCount - 5) * 1.5; // -1.5 per excess mention
    }
    if (emojiCount > 8) {
        score -= (emojiCount - 8) * 0.5; // -0.5 per excess emoji
    }

    // 7. Engagement boost (diminishing returns to keep room for less popular posts)
    const likeCount = item.post.likeCount ?? 0;
    const repostCount = item.post.repostCount ?? 0;
    const replyCount = item.post.replyCount ?? 0;
    const quoteCount = item.post.quoteCount ?? 0;
    const engagementRaw =
        likeCount +
        repostCount * 1.5 +
        replyCount * 2 +
        quoteCount * 1.2;
    const engagementScore = Math.log10(1 + engagementRaw);
    score += engagementScore * 4;
    if (engagementRaw > 0) {
        score += 0.5;
    }

    // 8. Freshness decay - favor recent content, but allow highly relevant old posts
    const ageHours = (Date.now() - new Date(item.post.indexedAt).getTime()) / 36e5;
    const ageDays = ageHours / 24;

    // Tiered decay: gentle for recent, aggressive for old
    if (ageDays <= 30) {
        // Last month: minimal penalty (-0.5 to -1.5 max)
        score -= ageDays * 0.05;
    } else if (ageDays <= 180) {
        // 1-6 months: moderate penalty
        score -= 1.5 + (ageDays - 30) * 0.1; // -1.5 to -16.5
    } else {
        // 6+ months: aggressive penalty (old content needs high relevance)
        score -= 16.5 + (ageDays - 180) * 0.15; // -16.5 to much more
    }

    // 9. Author saturation penalty (limit same author dominance)
    const authorCount = authorSeen.get(did) ?? 0;
    score -= authorCount * 3; // Increased penalty for repeated authors
    authorSeen.set(did, authorCount + 1);

    return score;
};

/**
 * Apply controlled entropy: Top-K stays ranked, tail gets shuffled
 * This preserves relevance at the top while allowing discovery
 */
const applyControlledEntropy = (
    posts: AppBskyFeedDefs.FeedViewPost[],
    context: SearchContext
): AppBskyFeedDefs.FeedViewPost[] => {
    if (posts.length === 0) return posts;

    // Score all posts
    const authorSeen = new Map<string, number>();
    const scored: ScoredPost[] = posts.map(item => ({
        item,
        score: scorePost(item, context, authorSeen),
    }));

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Top-K stays in order (relevance)
    const TOP_K = 10;
    const TAIL_END = 30;

    const top = scored.slice(0, TOP_K).map(s => s.item);
    const tail = shuffleArray(scored.slice(TOP_K, TAIL_END).map(s => s.item));
    const rest = scored.slice(TAIL_END).map(s => s.item);

    // Combine and diversify to avoid author clustering
    return diversifyResults([...top, ...tail, ...rest]);
};

export function useRelatedPosts({ post, enabled = false }: UseRelatedPostsProps) {
    const { agent, api } = useSession();

    // Build search context from the post
    const searchContext = useMemo((): SearchContext | null => {
        if (!enabled || !post) return null;

        const text = (post.record as any)?.text || '';
        const langs = (post.record as any)?.langs || [];
        const altText = extractAltText(post.embed);

        const hashtags = extractHashtags(text);
        const keywords = extractKeywords(text + ' ' + altText, langs);

        return {
            keywords,
            hashtags,
            authorDid: post.author.did,
            langs,
        };
    }, [post, enabled]);

    // Build search strategies with weights for query expansion
    const searchStrategies = useMemo(() => {
        if (!searchContext || !post) return [];

        const { hashtags, keywords } = searchContext;
        const text = (post.record as any)?.text || '';
        const langs = (post.record as any)?.langs || [];
        const altText = extractAltText(post.embed);
        const altKeywords = extractKeywords(altText, langs);

        // Query expansion with weights (matching scoring priorities)
        const queries: { q: string; weight: number }[] = [];

        // Keywords have HIGHEST weight (actual content)
        keywords.slice(0, 5).forEach(k => queries.push({ q: k, weight: 4 }));

        // Alt-text keywords are valuable (image context, usually spam-free)
        altKeywords.slice(0, 3).forEach(k => queries.push({ q: k, weight: 3 }));

        // Hashtags have REDUCED weight (can be spammy)
        hashtags.slice(0, 2).forEach(h => queries.push({ q: h, weight: 2 }));

        // Remove duplicates by query string
        const uniqueQueries = queries.filter((q, i, arr) =>
            arr.findIndex(x => x.q.toLowerCase() === q.q.toLowerCase()) === i
        );

        return uniqueQueries.filter(q => q.q.trim().length > 0);
    }, [searchContext, post]);

    const searchStrategiesKey = useMemo(() => {
        return searchStrategies.map(s => s.q.toLowerCase()).join('|');
    }, [searchStrategies]);

    const {
        data,
        isLoading,
        isFetchingNextPage,
        fetchNextPage,
        hasNextPage,
    } = useInfiniteQuery({
        queryKey: ['related-posts-v3', post?.uri, post?.author?.did, searchStrategiesKey],
        queryFn: async ({ pageParam }) => {
            if (!post) return { posts: [], nextCursors: undefined };
            const authorPosts: AppBskyFeedDefs.FeedViewPost[] = [];
            const searchPosts: AppBskyFeedDefs.FeedViewPost[] = [];
            const seenUris = new Set<string>();

            const cursors = pageParam || {
                page: 0,
                author: undefined as string | null | undefined,
                searches: searchStrategies.map(() => undefined as string | null | undefined),
            };

            let hasMoreAuthor = false;
            let hasMoreSearch = false;

            // 1. Author Posts (limited to ~25% of results)
            try {
                const authorRes = await api.app.bsky.feed.getAuthorFeed({
                    actor: post.author.did,
                    limit: 10, // Reduced from 15 to limit author dominance
                    filter: 'posts_no_replies',
                    cursor: typeof cursors.author === 'string' ? cursors.author : undefined,
                });

                authorRes.data.feed.forEach(item => {
                    if (item.post.uri !== post.uri && isOriginalPost(item)) {
                        seenUris.add(item.post.uri);
                        authorPosts.push(item);
                    }
                });

                cursors.author = authorRes.data.cursor ?? null;
                hasMoreAuthor = cursors.author !== null;
            } catch (e) {
                console.error('RelatedPosts: Error fetching author posts', e);
            }

            // 2. Multi-Query Search with weighted accumulation
            if (agent?.session && searchStrategies.length > 0) {
                // Use multiple strategies per page for better recall
                const pageIndex = typeof cursors.page === 'number' ? cursors.page : 0;
                const start = (pageIndex * 2) % searchStrategies.length;
                const indices = [start, (start + 1) % searchStrategies.length].filter((v, i, a) => a.indexOf(v) === i);
                const queriesToRun = indices.map(i => ({ index: i, q: searchStrategies[i].q }));

                const tasks = queriesToRun.map(({ index, q }) => async () => {
                    if (!q) return;
                    if (cursors.searches[index] === null) return;

                    try {
                        const searchRes = await agent.app.bsky.feed.searchPosts({
                            q,
                            limit: 15,
                            sort: 'latest', // Use 'latest' to avoid popularity bias
                            cursor: typeof cursors.searches[index] === 'string' ? cursors.searches[index] : undefined,
                        });

                        searchRes.data.posts.forEach(p => {
                            const feedItem = { post: p } as AppBskyFeedDefs.FeedViewPost;
                            if (p.uri !== post.uri && isOriginalPost(feedItem)) {
                                if (!seenUris.has(p.uri)) {
                                    seenUris.add(p.uri);
                                    searchPosts.push(feedItem);
                                }
                            }
                        });

                        cursors.searches[index] = searchRes.data.cursor ?? null;
                    } catch (e) {
                        console.error('RelatedPosts: Error fetching search posts for:', q, e);
                    }
                });

                await Promise.all(tasks.map(t => t()));
                cursors.page = pageIndex + 1;
                hasMoreSearch = cursors.searches.some((c: any) => c !== null);
            }

            // Combine all posts
            const combined = [...authorPosts, ...searchPosts];

            // Apply scoring and controlled entropy if we have context
            const ranked = searchContext
                ? applyControlledEntropy(combined, searchContext)
                : combined;

            const hasMore = hasMoreAuthor || hasMoreSearch;

            return {
                posts: ranked,
                nextCursors: hasMore ? cursors : undefined,
            };
        },
        initialPageParam: undefined as any,
        getNextPageParam: (lastPage) => lastPage.nextCursors,
        enabled: !!post?.uri && !!api && enabled && !!searchContext,
    });

    const relatedPosts = useMemo(() => {
        if (!data?.pages) return [];

        const set = new Map<string, AppBskyFeedDefs.FeedViewPost>();
        data.pages.forEach(page => {
            page.posts.forEach(item => {
                const uri = item.post.uri;
                if (!set.has(uri)) {
                    set.set(uri, item);
                }
            });
        });

        return Array.from(set.values());
    }, [data?.pages]);

    return {
        posts: relatedPosts,
        isLoading,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage
    };
}
