import type { AppBskyFeedDefs, BskyAgent } from '@atproto/api';
import { upsertProfileCache } from '@/core/state/profileCache';
import { PriorityLimiter, mergedAbortWithTimeout, throwIfAborted } from '@/core/utils/concurrency';
import { filterFeedItemsForApp } from '@/core/services/ContentFilterService';

/** Limiter compartilhado para fan-out RSS (follows + heads). */
export const channelLimiter = new PriorityLimiter();

const FOLLOW_PAGE_LIMIT = 100;

/**
 * Follows como fonte da verdade do RSS (canal = perfil).
 * Usado pelo useChannelHeads (bootstrap) e pelo prefetch da Navbar.
 * Mantido aqui para os dois usarem a mesma queryKey/queryFn.
 */
export async function fetchFollowsDids(
  agent: BskyAgent,
  ownerDid: string,
  max = Number.POSITIVE_INFINITY,
  signal?: AbortSignal,
): Promise<string[]> {
  const dids: string[] = [];
  let cursor: string | undefined;
  const seenCursors = new Set<string>();
  do {
    throwIfAborted(signal);
    const request = mergedAbortWithTimeout(10000, signal);
    const res = await agent.getFollows({ actor: ownerDid, limit: FOLLOW_PAGE_LIMIT, cursor }, { signal: request.signal }).finally(request.cleanup);
    const follows = res?.data?.follows ?? [];
    for (const p of follows) {
      if (p?.did) {
        dids.push(p.did);
        upsertProfileCache(p);
      }
      if (dids.length >= max) break;
    }
    cursor = res.data.cursor;
    if (cursor && seenCursors.has(cursor)) throw new Error('Repeated follows cursor');
    if (cursor) seenCursors.add(cursor);
  } while (cursor && dids.length < max);
  return Array.from(new Set(dids));
}

/** Bounded scan: a quote/repost must not hide the author's preceding update. */
export async function fetchChannelHead(
  agent: BskyAgent,
  did: string,
  signal?: AbortSignal,
): Promise<AppBskyFeedDefs.FeedViewPost | null> {
  return channelLimiter.run(async () => {
    throwIfAborted(signal);
    const request = mergedAbortWithTimeout(10000, signal);
    try {
      let cursor: string | undefined;
      for (let page = 0; page < 3; page++) {
        const { data } = await agent.getAuthorFeed({
          actor: did, limit: 10, filter: 'posts_no_replies', includePins: false, cursor,
        }, { signal: request.signal });
        const head = filterFeedItemsForApp(data.feed).find(item => item.post.author.did === did);
        if (head) return head;
        if (!data.cursor || data.cursor === cursor) break;
        cursor = data.cursor;
      }
      return null;
    } finally {
      request.cleanup();
    }
  }, 'low', signal);
}
