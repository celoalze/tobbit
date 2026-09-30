import { StorageService } from '@/core/services/StorageService';

const LATEST_KEY_PREFIX = 'tobbit_latest_v1';
// 250 heads × snapshot já cobre 2-3x o inbox real; acima disso o parse no
// boot e o AsyncStorage (teto ~6MB em Android fraco) degradam o startup.
const MAX_ENTRIES = 250;

export type PersistedHead = {
  uri: string;
  cid?: string;
  indexedAt: string;
  authorDid: string;
  // FeedViewPost mínimo para renderizar InboxStatus sem refetch
  snapshot?: unknown;
};

function keyFor(ownerDid: string): string {
  return `${LATEST_KEY_PREFIX}:${ownerDid || 'anon'}`;
}

/** Carrega heads persistidos — evita re-bootstrap caro a cada abertura. */
export async function loadLatestHeads(ownerDid: string): Promise<Map<string, PersistedHead>> {
  try {
    const raw = await StorageService.general.getItem(keyFor(ownerDid));
    if (!raw) return new Map();
    const arr = JSON.parse(raw) as PersistedHead[];
    const map = new Map<string, PersistedHead>();
    for (const h of arr.slice(0, MAX_ENTRIES)) {
      if (h?.authorDid && h?.uri) map.set(h.authorDid, h);
    }
    return map;
  } catch {
    return new Map();
  }
}

/** Persiste heads com debounce feito pelo chamador (não a cada merge). */
export async function saveLatestHeads(ownerDid: string, map: Map<string, unknown>): Promise<void> {
  try {
    const arr: PersistedHead[] = [];
    for (const [, item] of map) {
      const it = item as any;
      const post = it?.post;
      if (!post?.uri || !post?.author?.did) continue;
      const isRepost = !!it?.reason;
      const activityDid = isRepost ? (it.reason as any)?.by?.did ?? post.author.did : post.author.did;
      const indexedAt = isRepost ? (it.reason as any)?.indexedAt ?? post.indexedAt : post.indexedAt;
      arr.push({
        uri: post.uri,
        cid: post.cid,
        indexedAt,
        authorDid: activityDid,
        snapshot: it,
      });
      if (arr.length >= MAX_ENTRIES) break;
    }
    await StorageService.general.setItem(keyFor(ownerDid), JSON.stringify(arr));
  } catch {
    // best-effort, nunca quebra inbox
  }
}
