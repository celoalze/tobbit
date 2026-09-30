import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppBskyFeedDefs, BskyAgent } from '@atproto/api';
import { useSession } from '@/core/state/session';
import { queryKeys } from '@/core/state/queryKeys';
import { upsertProfileCache } from '@/core/state/profileCache';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';
import { loadLatestHeads, saveLatestHeads } from '@/core/state/latestCache';
import { channelLimiter as limiter, fetchFollowsDids } from '@/features/inbox/api/channelApi';
import { activityAuthorDid, effectiveTimeMs as getEffectiveTimeMs } from '@/features/inbox/utils/inboxStore';

const HEAD_LIMIT = 1;
const HEAD_CHUNK = 25;

async function fetchHeadForDid(
  agent: BskyAgent,
  did: string,
): Promise<AppBskyFeedDefs.FeedViewPost | null> {
  return limiter.run(async () => {
    try {
      const res = await (agent as any).getAuthorFeed({
        actor: did,
        limit: HEAD_LIMIT,
        filter: 'posts_no_replies',
      });
      const feed = filterFeedItemsForApp(res?.data?.feed ?? []);
      return feed[0] ?? null;
    } catch {
      return null;
    }
  }, 'low');
}

/**
 * RSS Social — 2 fases:
 * 1) Bootstrap: follows + head limit:1 por DID (paralelo, persistido)
 * 2) Live: timeline página 1 faz merge incremental (barato)
 *
 * Retorna lista ordenada latest-by-author pronta para InboxStatus.
 */
export function useChannelHeads(opts?: { enabled?: boolean }) {
  const { agent, session } = useSession();
  const queryClient = useQueryClient();
  const ownerDid = session?.did ?? '';
  const enabled = (opts?.enabled ?? true) && !!agent && !!ownerDid;

  const [liveItems, setLiveItems] = useState<Map<string, AppBskyFeedDefs.FeedViewPost>>(new Map());
  const persistedLoadedRef = useRef(false);

  // 1) follows como fonte da verdade (não timeline scan)
  const followsQuery = useQuery({
    queryKey: queryKeys.follows(ownerDid),
    queryFn: () => fetchFollowsDids(agent!, ownerDid),
    enabled,
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 60,
  });

  // 2) heads — 1 por DID, com cache persistido como placeholder
  const headsQuery = useQuery({
    queryKey: queryKeys.channelHeads(ownerDid),
    queryFn: async () => {
      const dids = followsQuery.data ?? [];
      // Hidrata placeholder persistido primeiro (stale-while-revalidate visual)
      if (!persistedLoadedRef.current) {
        persistedLoadedRef.current = true;
        void loadLatestHeads(ownerDid).then((persisted) => {
          if (persisted.size === 0) return;
          setLiveItems((prev) => {
            const next = new Map(prev);
            for (const [did, h] of persisted) {
              if (!next.has(did) && (h as any)?.snapshot) {
                next.set(did, (h as any).snapshot as AppBskyFeedDefs.FeedViewPost);
              }
            }
            return next;
          });
        });
      }
      // Streaming por chunks: cada lote de heads já entra no liveItems —
      // TTI cai de ~30s (300 follows) para o primeiro lote (~2-3s).
      const map = new Map<string, AppBskyFeedDefs.FeedViewPost>();
      for (let i = 0; i < dids.length; i += HEAD_CHUNK) {
        const slice = dids.slice(i, i + HEAD_CHUNK);
        const results = await Promise.all(slice.map((did) => fetchHeadForDid(agent!, did)));
        let chunkChanged = false;
        const chunk = new Map<string, AppBskyFeedDefs.FeedViewPost>();
        results.forEach((item, j) => {
          if (!item) return;
          const did = slice[j];
          const keyDid = activityAuthorDid(item) ?? did;
          map.set(keyDid, item);
          chunk.set(keyDid, item);
          chunkChanged = true;
          // Pre-popula caches para navegação instantânea (padrão já usado no InboxLogic)
          try {
            upsertProfileCache((item as any)?.post?.author);
            const uri = (item as any)?.post?.uri;
            if (uri) {
              queryClient.setQueryData(queryKeys.feedAuthor(did), (old: any) => old ?? { pages: [{ feed: [item] }] });
            }
          } catch { /* noop */ }
        });
        if (chunkChanged) {
          setLiveItems((prev) => {
            const next = new Map(prev);
            for (const [did, item] of chunk) {
              const cur = next.get(did);
              if (!cur || getEffectiveTimeMs(item) > getEffectiveTimeMs(cur)) next.set(did, item);
            }
            return next;
          });
        }
      }
      // Reconciliação final: live (poll/persistido) mais novo que bootstrap vence.
      setLiveItems((prev) => {
        const next = new Map(map);
        for (const [did, live] of prev) {
          const cur = next.get(did);
          if (!cur || getEffectiveTimeMs(live) > getEffectiveTimeMs(cur)) next.set(did, live);
        }
        return next;
      });
      void saveLatestHeads(ownerDid, map);
      return map;
    },
    enabled: enabled && !!followsQuery.data,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 30,
  });

  // 3) mergeTimelinePage — chamado pelo poll leve (timeline página 1).
  // Semântica idêntica ao InboxStore (canal = repostador se repost).
  const mergeTimelinePage = useCallback(
    (feed: AppBskyFeedDefs.FeedViewPost[]) => {
      if (!feed?.length) return false;
      let changed = false;
      setLiveItems((prev) => {
        const next = new Map(prev);
        for (const item of feed) {
          const did = activityAuthorDid(item);
          if (!did) continue;
          const cur = next.get(did);
          if (!cur || getEffectiveTimeMs(item) > getEffectiveTimeMs(cur)) {
            next.set(did, item);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      return changed;
    },
    [],
  );

  const posts = useMemo(() => {
    const base = headsQuery.data ?? new Map<string, AppBskyFeedDefs.FeedViewPost>();
    // liveItems tem precedência (mais fresco que bootstrap)
    const merged = new Map(base);
    for (const [did, live] of liveItems) {
      const cur = merged.get(did);
      if (!cur || getEffectiveTimeMs(live) > getEffectiveTimeMs(cur)) merged.set(did, live);
    }
    return Array.from(merged.values()).sort((a, b) => getEffectiveTimeMs(b) - getEffectiveTimeMs(a));
  }, [headsQuery.data, liveItems]);

  // Persiste periodicamente (não a cada merge) — evita write storm
  const lastPersistRef = useRef(0);
  useEffect(() => {
    const now = Date.now();
    if (now - lastPersistRef.current < 30000 || posts.length === 0) return;
    lastPersistRef.current = now;
    const map = new Map<string, AppBskyFeedDefs.FeedViewPost>();
    for (const p of posts) {
      const did = (p as any)?.post?.author?.did ?? (p as any)?.reason?.by?.did;
      if (did) map.set(did, p);
    }
    void saveLatestHeads(ownerDid, map);
  }, [posts, ownerDid]);

  return {
    posts,
    isLoading: followsQuery.isLoading || headsQuery.isLoading,
    isRefetching: followsQuery.isRefetching || headsQuery.isRefetching,
    refetch: useCallback(async () => {
      await followsQuery.refetch();
      await headsQuery.refetch();
    }, [followsQuery, headsQuery]),
    mergeTimelinePage,
    followsCount: followsQuery.data?.length ?? 0,
    /** Mapa completo do último bootstrap (para reconciliar unfollows). */
    headsMap: (headsQuery.data ?? null) as Map<string, AppBskyFeedDefs.FeedViewPost> | null,
    /** follows já resolveu (mesmo com erro) — base para CTA de 0 follows. */
    followsSettled: followsQuery.isFetched,
    /** bootstrap de heads concluído (map completo disponível). */
    bootstrapDone: headsQuery.isFetched,
    error: followsQuery.error ?? headsQuery.error,
  };
}
