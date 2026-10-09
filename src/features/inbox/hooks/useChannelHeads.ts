import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppBskyFeedDefs } from '@atproto/api';
import { useSession } from '@/core/state/session';
import { queryKeys } from '@/core/state/queryKeys';
import { upsertProfileCache } from '@/core/state/profileCache';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';
import { loadLatestHeads, saveLatestHeads } from '@/core/state/latestCache';
import { fetchChannelHead, fetchFollowsDids } from '@/features/inbox/api/channelApi';
import { effectiveTimeMs } from '@/features/inbox/utils/inboxStore';
import { throwIfAborted } from '@/core/utils/concurrency';

type Head = AppBskyFeedDefs.FeedViewPost;
type Heads = Map<string, Head>;
const HEAD_CHUNK = 25;
const HEAD_STALE_MS = 1000 * 60 * 10;

/** Channels are followed profiles; cached heads render before background refresh. */
export function useChannelHeads(opts?: { enabled?: boolean }) {
  const { agent, session } = useSession();
  const queryClient = useQueryClient();
  const ownerDid = session?.did ?? '';
  const enabled = (opts?.enabled ?? true) && !!agent && !!ownerDid;
  const currentOwner = useRef(ownerDid);
  currentOwner.current = ownerDid;
  const [live, setLive] = useState<{ owner: string; items: Heads }>({ owner: ownerDid, items: new Map() });
  const lastPersist = useRef(0);

  const merge = useCallback((items: Head[], owner: string) => {
    if (currentOwner.current !== owner) return;
    setLive(previous => {
      const next = new Map(previous.owner === owner ? previous.items : []);
      for (const item of filterFeedItemsForApp(items)) {
        const did = item.post.author.did;
        const old = next.get(did);
        if (!old || effectiveTimeMs(item) > effectiveTimeMs(old)) next.set(did, item);
      }
      return { owner, items: next };
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    lastPersist.current = 0;
    void loadLatestHeads(ownerDid).then(persisted => {
      if (!active) return;
      const snapshots: Head[] = [];
      for (const head of persisted.values()) {
        const snapshot = head.snapshot as Head | undefined;
        if (snapshot?.post?.author?.did && snapshot.post.uri) snapshots.push(snapshot);
      }
      merge(snapshots, ownerDid);
    });
    return () => { active = false; };
  }, [enabled, ownerDid, merge]);

  const followsQuery = useQuery({
    queryKey: queryKeys.follows(ownerDid),
    queryFn: ({ signal }) => fetchFollowsDids(agent!, ownerDid, undefined, signal),
    enabled,
    staleTime: HEAD_STALE_MS,
    gcTime: 1000 * 60 * 60,
  });
  const followedDids = useMemo(() => new Set(followsQuery.data ?? []), [followsQuery.data]);

  const headsQuery = useQuery({
    queryKey: [...queryKeys.channelHeads(ownerDid), followsQuery.dataUpdatedAt],
    queryFn: async ({ signal }) => {
      const map: Heads = new Map();
      const dids = followsQuery.data ?? [];
      let failed = 0;
      for (let i = 0; i < dids.length; i += HEAD_CHUNK) {
        throwIfAborted(signal);
        const slice = dids.slice(i, i + HEAD_CHUNK);
        const results = await Promise.allSettled(slice.map(did => queryClient.fetchQuery({
          queryKey: queryKeys.channelHead(did, ownerDid),
          queryFn: () => fetchChannelHead(agent!, did, signal),
          staleTime: HEAD_STALE_MS,
          gcTime: 1000 * 60 * 30,
          retry: false,
        }).then(item => {
          if (signal.aborted || !item) return;
          map.set(did, item);
          if (currentOwner.current !== ownerDid) return;
          upsertProfileCache(item.post.author);
          // Stream each result, without waiting for the slowest author in the batch.
          merge([item], ownerDid);
        })));
        throwIfAborted(signal);
        failed += results.filter(result => result.status === 'rejected').length;
      }
      // Partial results remain visible; never treat an upstream failure as unfollow.
      if (failed > 0) throw new Error(`Channel refresh failed for ${failed} profiles`);
      return map;
    },
    enabled: enabled && followsQuery.isSuccess,
    staleTime: HEAD_STALE_MS,
    gcTime: 1000 * 60 * 30,
    retry: false,
  });

  const posts = useMemo(() => {
    const merged = new Map(headsQuery.data ?? []);
    if (live.owner === ownerDid) {
      for (const [did, item] of live.items) {
        const old = merged.get(did);
        if (!old || effectiveTimeMs(item) > effectiveTimeMs(old)) merged.set(did, item);
      }
    }
    return Array.from(merged.values())
      .filter(item => !followsQuery.isSuccess || followedDids.has(item.post.author.did))
      .sort((a, b) => effectiveTimeMs(b) - effectiveTimeMs(a));
  }, [headsQuery.data, live, ownerDid, followsQuery.isSuccess, followedDids]);

  useEffect(() => {
    if (!enabled || !followsQuery.isSuccess || posts.length === 0) return;
    const persist = () => {
      lastPersist.current = Date.now();
      void saveLatestHeads(ownerDid, new Map(posts.map(item => [item.post.author.did, item])));
    };
    const remaining = 30000 - (Date.now() - lastPersist.current);
    if (remaining <= 0) { persist(); return; }
    const timer = setTimeout(persist, remaining);
    return () => clearTimeout(timer);
  }, [enabled, followsQuery.isSuccess, posts, ownerDid]);

  return {
    posts,
    isLoading: followsQuery.isLoading || headsQuery.isLoading,
    isRefetching: followsQuery.isRefetching || headsQuery.isRefetching,
    refetch: useCallback(async () => {
      const result = await followsQuery.refetch();
      if (result.isSuccess) {
        await queryClient.invalidateQueries({ queryKey: ['channel', 'head', ownerDid], refetchType: 'none' });
        await headsQuery.refetch();
      }
    }, [followsQuery, headsQuery, queryClient, ownerDid]),
    mergeTimelinePage: useCallback((feed: Head[]) => {
      if (currentOwner.current !== ownerDid) return;
      for (const item of filterFeedItemsForApp(feed)) {
        queryClient.setQueryData<Head | null>(queryKeys.channelHead(item.post.author.did, ownerDid), old =>
          !old || effectiveTimeMs(item) > effectiveTimeMs(old) ? item : old);
      }
      merge(feed, ownerDid);
    }, [merge, ownerDid, queryClient]),
    followsCount: followsQuery.data?.length ?? 0,
    followedDids,
    headsMap: headsQuery.data ?? null,
    followsSettled: followsQuery.isSuccess,
    bootstrapDone: headsQuery.isSuccess,
    error: followsQuery.error ?? headsQuery.error,
  };
}
