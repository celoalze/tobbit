import type { BskyAgent } from '@atproto/api';
import { upsertProfileCache } from '@/core/state/profileCache';
import { PriorityLimiter } from '@/core/utils/concurrency';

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
  max = 500,
): Promise<string[]> {
  const dids: string[] = [];
  let cursor: string | undefined;
  do {
    const res = await (agent as any).getFollows({ actor: ownerDid, limit: FOLLOW_PAGE_LIMIT, cursor });
    const follows = res?.data?.follows ?? [];
    for (const p of follows) {
      if (p?.did) {
        dids.push(p.did);
        upsertProfileCache(p);
      }
      if (dids.length >= max) break;
    }
    cursor = res?.data?.cursor;
  } while (cursor && dids.length < max);
  return Array.from(new Set(dids));
}
