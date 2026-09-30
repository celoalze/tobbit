import { BskyAgent } from "@atproto/api";
import { get, set } from "../utils/cache";
import { filterFeedItemsForApp } from "@/core/services/ContentFilterService";

const UNREAD_CACHE_TTL = 30 * 1000; // 30s — lista usa dot, detalhe usa count exato

/** RSS: lista só precisa saber hasUnread (O(1)). Count exato é lazy no detalhe. */
export const hasUnreadForProfile = async (
  agent: BskyAgent,
  did: string,
  lastReadIso: string | null,
  lastReadUri?: string | null,
  signal?: AbortSignal
): Promise<boolean> => {
  if (!lastReadIso && !lastReadUri) return true; // nunca lido = unread
  try {
    const feed = await (agent.app.bsky.feed.getAuthorFeed as any)(
      { actor: did, limit: 1, filter: 'posts_no_replies' },
      { signal },
    );
    const head = filterFeedItemsForApp(feed?.data?.feed ?? [])[0] as any;
    if (!head?.post) return false;
    if (lastReadUri && head.post.uri === lastReadUri) return false;
    if (lastReadIso && head.post.indexedAt <= lastReadIso) return false;
    return true;
  } catch {
    return false;
  }
};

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

  // Fast path O(1): head limit:1 decide 0 ou >=1 sem scan
  const hasUnread = await hasUnreadForProfile(agent, did, lastReadIso, lastReadUri, signal);
  if (!hasUnread) {
    set(cacheKey, 0, UNREAD_CACHE_TTL);
    return 0;
  }

  // Slow path: só quando há unread e o detalhe precisa do número exato.
  // Limitado a 3 páginas (300 posts) para não DDoSar o AppView.
  // Lista usa dot — não chama este path.
  let cursor: string | undefined;
  let count = 0;
  const limit = 100;
  let pages = 0;

  while (pages < 3) {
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
    pages += 1;
  }

  // Cap: se passou de 3 páginas, retorna 300+ como "muitos" sem continuar scan
  set(cacheKey, count, UNREAD_CACHE_TTL);

  return count;
};
