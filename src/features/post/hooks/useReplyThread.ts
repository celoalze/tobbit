import { useState, useCallback, useMemo } from 'react';
import { useSession } from '@/core/state/session';

/**
 * Thread reply type from AT Protocol
 */
interface ThreadViewPost {
    $type?: string;
    post: {
        uri: string;
        cid: string;
        author: {
            did: string;
            handle: string;
            displayName?: string;
            avatar?: string;
        };
        record: {
            text?: string;
            reply?: {
                root: { uri: string; cid: string };
                parent: { uri: string; cid: string };
            };
            [key: string]: any;
        };
        embed?: any;
        likeCount?: number;
        replyCount?: number;
        repostCount?: number;
        indexedAt: string;
        viewer?: {
            like?: string;
            repost?: string;
        };
        labels?: any[];
    };
    replies?: ThreadViewPost[];
}

interface UseReplyThreadResult {
    // Estado de expansão por URI
    expandedReplies: Set<string>;
    toggleExpand: (uri: string) => void;
    isExpanded: (uri: string) => boolean;

    // Carregamento de sub-replies
    loadReplies: (uri: string) => Promise<ThreadViewPost[] | null>;
    replyCache: Map<string, ThreadViewPost[]>;
    isLoading: (uri: string) => boolean;

    // Helpers
    hasChildren: (reply: ThreadViewPost) => boolean;
    getChildrenCount: (reply: ThreadViewPost) => number;

    // Progressive Loading
    visibleCount: number;
    loadMoreReplies: () => Promise<void>;
    isLoadingMore: boolean;
}

/**
 * useReplyThread - Custom hook for managing hierarchical reply thread state
 * Handles expansion state, lazy loading, and caching of nested replies
 */
export function useReplyThread(totalRepliesCount: number = 0): UseReplyThreadResult {
    const { api } = useSession();
    const BATCH_SIZE = 15;

    // State for which replies are expanded
    const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());

    // Cache for loaded replies (uri -> replies[])
    const [replyCache, setReplyCache] = useState<Map<string, ThreadViewPost[]>>(new Map());

    // Loading state for each URI being fetched (nested replies)
    const [loadingReplies, setLoadingReplies] = useState<Set<string>>(new Set());

    // Progressive Loading State
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    /**
     * Load more replies (simulated async to allow UI render)
     */
    const loadMoreReplies = useCallback(async () => {
        if (visibleCount >= totalRepliesCount || isLoadingMore) return;

        setIsLoadingMore(true);

        // Slight delay to allow spinner to render and prevent UI freeze
        return new Promise<void>((resolve) => {
            setTimeout(() => {
                setVisibleCount(prev => prev + BATCH_SIZE);
                setIsLoadingMore(false);
                resolve();
            }, 50); // Small delay for UX
        });
    }, [visibleCount, totalRepliesCount, isLoadingMore]);

    /**
     * Toggle expansion state for a reply
     */
    const toggleExpand = useCallback((uri: string) => {
        setExpandedReplies(prev => {
            const next = new Set(prev);
            if (next.has(uri)) {
                next.delete(uri);
            } else {
                next.add(uri);
            }
            return next;
        });
    }, []);

    /**
     * Check if a reply is expanded
     */
    const isExpanded = useCallback((uri: string) => {
        return expandedReplies.has(uri);
    }, [expandedReplies]);

    /**
     * Check if a reply is currently loading
     */
    const isLoading = useCallback((uri: string) => {
        return loadingReplies.has(uri);
    }, [loadingReplies]);

    /**
     * Load nested replies for a given reply URI
     * Uses getPostThread with depth=2 to get immediate children
     */
    const loadReplies = useCallback(async (uri: string): Promise<ThreadViewPost[] | null> => {
        // Return cached if available
        if (replyCache.has(uri)) {
            return replyCache.get(uri) || null;
        }

        // Prevent duplicate fetches
        if (loadingReplies.has(uri)) {
            return null;
        }

        try {
            setLoadingReplies(prev => new Set(prev).add(uri));

            const response = await api.app.bsky.feed.getPostThread({
                uri: decodeURIComponent(uri),
                depth: 2, // Get 2 levels deep from this reply
                parentHeight: 0, // Don't need parent context
            });

            const thread = response.data.thread;

            if (thread && 'replies' in thread && Array.isArray(thread.replies)) {
                const replies = thread.replies as ThreadViewPost[];

                // Cache the results
                setReplyCache(prev => {
                    const next = new Map(prev);
                    next.set(uri, replies);
                    return next;
                });

                return replies;
            }

            return [];
        } catch (error) {
            console.error('Failed to load nested replies:', error);
            return null;
        } finally {
            setLoadingReplies(prev => {
                const next = new Set(prev);
                next.delete(uri);
                return next;
            });
        }
    }, [api, replyCache, loadingReplies]);

    /**
     * Check if a reply has children (either from replies array or replyCount)
     */
    const hasChildren = useCallback((reply: ThreadViewPost): boolean => {
        if (reply.replies && reply.replies.length > 0) {
            return true;
        }
        if (reply.post?.replyCount && reply.post.replyCount > 0) {
            return true;
        }
        return false;
    }, []);

    /**
     * Get the number of children for a reply
     */
    const getChildrenCount = useCallback((reply: ThreadViewPost): number => {
        // If we have loaded replies, use that count
        if (reply.replies && reply.replies.length > 0) {
            return reply.replies.length;
        }
        // Otherwise use the replyCount from the post
        return reply.post?.replyCount || 0;
    }, []);

    return {
        expandedReplies,
        toggleExpand,
        isExpanded,
        loadReplies,
        replyCache,
        isLoading,
        hasChildren,
        getChildrenCount,
        // Progressive Loading
        visibleCount,
        loadMoreReplies,
        isLoadingMore,
    };
}

export type { ThreadViewPost, UseReplyThreadResult };
