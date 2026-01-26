import { BskyAgent } from "@atproto/api";
import { get, set } from "../utils/cache";
import { filterFeedItemsForApp } from "@/core/services/ContentFilterService";

const UNREAD_CACHE_TTL = 15 * 1000; // 15 seconds

export const getUnreadCountForProfile = async (
  agent: BskyAgent,
  did: string,
  lastReadIso: string | null,
  lastReadUri?: string | null,
  signal?: AbortSignal
): Promise<number> => {
  const cacheKey = `unread-count-${did}-${lastReadIso || "none"}-${lastReadUri || "none"}`;
  const cachedCount = get<number>(cacheKey);

  if (cachedCount !== null) {
    return cachedCount;
  }

  // If there's no prior read state, count the first page (up to 100) as unread for speed.
  if (!lastReadIso && !lastReadUri) {
    const feed = await (agent.app.bsky.feed.getAuthorFeed as any)({ actor: did, limit: 100 }, { signal });
    const count = filterFeedItemsForApp(feed.data.feed).length;
    set(cacheKey, count, UNREAD_CACHE_TTL);
    return count;
  }

  let cursor: string | undefined;
  let count = 0;
  const limit = 100;

  while (true) {
    const feed = await (agent.app.bsky.feed.getAuthorFeed as any)({
      actor: did,
      limit,
      cursor,
    }, { signal });

    if (!feed.data.feed.length) {
      break;
    }

    let shouldBreak = false;
    const filtered = filterFeedItemsForApp(feed.data.feed);
    for (const item of filtered) {
      const post = item.post;
      // If we reached the last read post by URI, stop here.
      if (lastReadUri && post.uri === lastReadUri) {
        shouldBreak = true;
        break;
      }
      // If timestamp boundary is provided, stop when we cross it or equal
      if (lastReadIso && post.indexedAt <= lastReadIso) {
        shouldBreak = true;
        break;
      }
      // Otherwise this post is newer than the boundary
      count++;
    }

    if (shouldBreak || !feed.data.cursor) {
      break;
    }

    cursor = feed.data.cursor;
  }

  set(cacheKey, count, UNREAD_CACHE_TTL);

  return count;
};
