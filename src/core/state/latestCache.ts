import type { AppBskyFeedDefs } from '@atproto/api';
import { StorageService } from '@/core/services/StorageService';
import { isChannelUpdate } from '@/core/utils/feedPolicy';

const PREFIX = 'tobbit_latest_v2';
const MAX_ENTRIES = 250;
const MAX_CHARS = 1000000;
const MAX_SNAPSHOT_CHARS = 32000;
export interface PersistedHead {
  uri: string;
  cid: string;
  indexedAt: string;
  authorDid: string;
  snapshot: AppBskyFeedDefs.FeedViewPost;
}

export function isHeadSnapshot(value: unknown): value is AppBskyFeedDefs.FeedViewPost {
  if (!value || typeof value !== 'object' || !('post' in value)) return false;
  const post = value.post;
  if (!post || typeof post !== 'object') return false;
  const candidate = post as Record<string, unknown>;
  const author = candidate.author as Record<string, unknown> | undefined;
  return typeof candidate.uri === 'string' && typeof candidate.cid === 'string' &&
    typeof candidate.indexedAt === 'string' && Number.isFinite(Date.parse(candidate.indexedAt)) &&
    !!author && typeof author.did === 'string' && typeof author.handle === 'string' &&
    !!candidate.record && typeof candidate.record === 'object' &&
    isChannelUpdate(value as AppBskyFeedDefs.FeedViewPost);
}

export async function loadLatestHeads(ownerDid: string): Promise<Map<string, PersistedHead>> {
  const result = new Map<string, PersistedHead>();
  if (!ownerDid) return result;
  try {
    const raw = await StorageService.general.getItem(`${PREFIX}:${ownerDid}`);
    if (!raw || raw.length > MAX_CHARS) return result;
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return result;
    for (const entry of entries.slice(0, MAX_ENTRIES)) {
      if (!entry || typeof entry !== 'object' || !('snapshot' in entry) || !isHeadSnapshot(entry.snapshot)) continue;
      const snapshot = entry.snapshot;
      result.set(snapshot.post.author.did, { uri: snapshot.post.uri, cid: snapshot.post.cid,
        indexedAt: snapshot.post.indexedAt, authorDid: snapshot.post.author.did, snapshot });
    }
  } catch { /* Cache corruption must not prevent startup. */ }
  return result;
}

export async function saveLatestHeads(ownerDid: string, map: ReadonlyMap<string, unknown>): Promise<void> {
  if (!ownerDid) return;
  try {
    const snapshots = Array.from(map.values()).filter(isHeadSnapshot)
      .sort((a, b) => Date.parse(b.post.indexedAt) - Date.parse(a.post.indexedAt));
    const serialized: string[] = [];
    let chars = 2;
    for (const snapshot of snapshots) {
      const entry: PersistedHead = { uri: snapshot.post.uri, cid: snapshot.post.cid,
        indexedAt: snapshot.post.indexedAt, authorDid: snapshot.post.author.did, snapshot };
      const json = JSON.stringify(entry);
      if (json.length > MAX_SNAPSHOT_CHARS || chars + json.length + 1 > MAX_CHARS) continue;
      serialized.push(json); chars += json.length + 1;
      if (serialized.length >= MAX_ENTRIES) break;
    }
    await StorageService.general.setItem(`${PREFIX}:${ownerDid}`, `[${serialized.join(',')}]`);
  } catch { /* Best effort bounded cache. */ }
}
