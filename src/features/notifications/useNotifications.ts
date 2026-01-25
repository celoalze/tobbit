import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSession } from '@/core/state/session';
import { useQueryClient } from '@tanstack/react-query';
import { PriorityLimiter } from '@/core/utils/concurrency';

export interface AppNotification {
  uri: string;
  cid: string;
  author: {
    did: string;
    handle: string;
    displayName?: string;
    avatar?: string;
  };
  reason: string;
  reasonSubject?: string;
  record: any;
  isRead: boolean;
  indexedAt: string;
  // Hydrated data
  post?: any;
  replyRef?: any;
}

const limiter = new PriorityLimiter();

function chunk<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

const useNotifications = () => {
  const { agent } = useSession();
  const queryClient = useQueryClient();
  const notificationMapRef = useRef<Map<string, AppNotification>>(new Map());
  const hydratedPostsRef = useRef<Map<string, any>>(new Map());
  const cursorRef = useRef<string | null | undefined>(undefined);

  const [version, setVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [isRefetching, setIsRefetching] = useState(false);

  const notifications = useMemo(() => {
    void version;
    return Array.from(notificationMapRef.current.values());
  }, [version]);

  const hydratePosts = useCallback(async (items: AppNotification[]) => {
    if (!agent) return;

    const hydrateCandidates = items.filter(
      n => ['like', 'repost', 'reply', 'mention', 'quote', 'subscribed-post'].includes(n.reason)
    );

    const urisToFetch = new Set<string>();
    hydrateCandidates.forEach(n => {
      if (['reply', 'mention', 'quote', 'subscribed-post'].includes(n.reason)) {
        urisToFetch.add(n.uri);
      } else if (n.reasonSubject) {
        urisToFetch.add(n.reasonSubject);
      }
    });

    const missingUris = Array.from(urisToFetch).filter(u => !hydratedPostsRef.current.has(u));
    if (missingUris.length === 0) {
      hydrateCandidates.forEach(n => {
        const relevantUri = ['reply', 'mention', 'quote', 'subscribed-post'].includes(n.reason) ? n.uri : (n.reasonSubject || '');
        const cached = hydratedPostsRef.current.get(relevantUri);
        if (cached && !n.post) n.post = cached;
      });
      setVersion(v => v + 1);
      return;
    }

    const chunks = chunk(missingUris, 25);
    const results = await Promise.all(
      chunks.map((uris) =>
        limiter.run(async () => {
          const res = await agent.getPosts({ uris });
          return res.success ? res.data.posts : [];
        }, 'low')
      )
    );

    results.flat().forEach((post: any) => {
      if (post?.uri) hydratedPostsRef.current.set(post.uri, post);
    });

    hydrateCandidates.forEach(n => {
      const relevantUri = ['reply', 'mention', 'quote', 'subscribed-post'].includes(n.reason) ? n.uri : (n.reasonSubject || '');
      const cached = hydratedPostsRef.current.get(relevantUri);
      if (cached && !n.post) n.post = cached;
    });

    setVersion(v => v + 1);
  }, [agent]);

  const fetchNotifications = useCallback(async (opts?: { limit?: number; replace?: boolean; cursor?: string | undefined }) => {
    if (!agent) return;

    const limit = opts?.limit ?? 50;
    const replace = opts?.replace ?? false;
    const startCursor = opts?.cursor ?? cursorRef.current;

    if (replace) {
      notificationMapRef.current.clear();
      cursorRef.current = undefined;
      setCursor(undefined);
      setVersion(v => v + 1);
    }

    setIsLoading(true);
    setError(null);

    try {
      let accumulatedNotifications: AppNotification[] = [];
      let nextCursor: string | undefined | null = startCursor;
      let loops = 0;
      const MAX_LOOPS = replace ? 3 : 1;
      const MIN_ITEMS = replace ? 10 : 1;

      while (loops < MAX_LOOPS) {
        if (accumulatedNotifications.length >= MIN_ITEMS) break;
        if (loops > 0 && !nextCursor) break;

        const response = await agent.listNotifications({ limit, cursor: typeof nextCursor === 'string' ? nextCursor : undefined });
        if (!response.success) throw new Error("Failed to fetch notifications");

        let rawNotifications = response.data.notifications as unknown as AppNotification[];
        nextCursor = response.data.cursor ?? null;

        rawNotifications.forEach(n => {
          const existing = notificationMapRef.current.get(n.uri);
          if (existing) {
            existing.isRead = n.isRead;
            existing.indexedAt = n.indexedAt;
          } else {
            notificationMapRef.current.set(n.uri, n);
            accumulatedNotifications.push(n);
          }
        });

        loops++;

        if (!nextCursor) break;
      }

      cursorRef.current = nextCursor ?? null;
      setCursor(nextCursor ?? null);

      if (accumulatedNotifications.length > 0) {
        await hydratePosts(accumulatedNotifications);
      } else {
        setVersion(v => v + 1);
      }

    } catch (e: any) {
      setError(e.message || 'Unknown error occurred');
    } finally {
      setIsLoading(false);
    }
  }, [agent, hydratePosts]);

  // Seed from Navbar prefetch (React Query cache) if available
  useEffect(() => {
    if (!agent) return;
    if (notificationMapRef.current.size > 0) return;

    const cached: any = queryClient.getQueryData(['notifications']);
    const firstPage = cached?.pages?.[0];
    const cachedNotifications = firstPage?.notifications as AppNotification[] | undefined;
    const cachedCursor = firstPage?.cursor as string | undefined;

    if (cachedNotifications && cachedNotifications.length > 0) {
      cachedNotifications.forEach(n => notificationMapRef.current.set(n.uri, n));
      cursorRef.current = cachedCursor ?? undefined;
      setCursor(cachedCursor ?? undefined);
      setIsLoading(false);
      setVersion(v => v + 1);
      void hydratePosts(cachedNotifications);
      return;
    }

    void fetchNotifications({ replace: true });
  }, [agent, queryClient, fetchNotifications, hydratePosts]);

  const loadMore = useCallback(() => {
    if (!isLoading && cursorRef.current) {
      void fetchNotifications();
    }
  }, [isLoading, fetchNotifications]);

  const refetch = useCallback(() => {
    if (!agent) return;
    setIsRefetching(true);
    void fetchNotifications({ replace: true })
      .finally(() => setIsRefetching(false));
  }, [agent, fetchNotifications]);

  return {
    notifications,
    isLoading,
    error,
    loadMore,
    refetch,
    isRefetching
  };
};

export default useNotifications;
