import type { BskyAgent } from '@atproto/api';
import { PriorityLimiter } from '@/core/utils/concurrency';
import { upsertProfileCache } from '@/core/state/profileCache';

const limiter = new PriorityLimiter();

function chunk<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

export async function getProfilesBatched(
  agent: BskyAgent,
  actors: string[],
  opts?: { chunkSize?: number; priority?: 'high' | 'low' }
): Promise<Record<string, any>> {
  const unique = Array.from(new Set(actors.filter(Boolean)));
  const chunkSize = opts?.chunkSize ?? 25;
  const priority = opts?.priority ?? 'low';

  const batches = chunk(unique, chunkSize);
  const results = await Promise.all(
    batches.map((batch) =>
      limiter.run(async () => {
        const res = await agent.app.bsky.actor.getProfiles({ actors: batch });
        return res.data.profiles;
      }, priority)
    )
  );

  const map: Record<string, any> = {};
  for (const profiles of results) {
    for (const profile of profiles) {
      upsertProfileCache(profile);
      if (profile?.did) map[profile.did] = profile;
    }
  }
  return map;
}
