import { isChannelUpdate } from '../../../core/utils/feedPolicy.ts';

export interface FeedItem {
  post?: { uri?: string; author?: { did?: string }; record?: unknown; embed?: unknown };
  reason?: unknown;
  reply?: unknown;
}
export interface InboxPage { feed: FeedItem[]; cursor?: string; unique: number; partial?: boolean }
export interface InboxInput { accessJwt: string; pdsUrl: string; cursor?: string; targetUnique: number; seenAuthors: string[] }
export interface FetchStats { calls: number; durationMs: number; pages: number }
export class InboxUpstreamError extends Error {
  readonly status: number;
  readonly retryAfter?: string;
  constructor(status: number, retryAfter?: string) {
    super('Inbox upstream unavailable'); this.status = status; this.retryAfter = retryAfter;
  }
}
export function isInboxPage(value: unknown): value is InboxPage {
  if (!value || typeof value !== 'object') return false;
  const page = value as Partial<InboxPage>;
  return Array.isArray(page.feed) && page.feed.length <= 200 && typeof page.unique === 'number' &&
    page.unique === page.feed.length && (page.cursor === undefined || typeof page.cursor === 'string') &&
    page.feed.every(item => isChannelUpdate(item) && typeof item.post?.author?.did === 'string');
}

/** Stateless aggregation of original updates; a cursor advances only after a page is consumed. */
export async function fetchInboxPage(input: InboxInput, deadlineAt: number, stats: FetchStats): Promise<InboxPage> {
  const heads = new Map<string, FeedItem>();
  const seen = new Set(input.seenAuthors);
  const newAuthors = new Set<string>();
  let cursor = input.cursor;
  let partial = false;
  for (let page = 0; page < 4 && Date.now() < deadlineAt; page++) {
    const params = new URLSearchParams({ limit: '50' });
    if (cursor) params.set('cursor', cursor);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(1, deadlineAt - Date.now()));
    const began = Date.now();
    stats.calls++;
    let data: unknown;
    try {
      const response = await fetch(`${input.pdsUrl}/xrpc/app.bsky.feed.getTimeline?${params}`, {
        signal: controller.signal, redirect: 'error', headers: { Authorization: `Bearer ${input.accessJwt}` },
      });
      if (!response.ok) throw new InboxUpstreamError(response.status, response.headers?.get('retry-after') ?? undefined);
      data = await response.json();
    } catch (error) {
      if (heads.size > 0 && controller.signal.aborted) { partial = true; break; }
      if (error instanceof InboxUpstreamError) throw error;
      throw new InboxUpstreamError(controller.signal.aborted ? 504 : 502);
    } finally { clearTimeout(timer); stats.durationMs += Date.now() - began; }
    if (!data || typeof data !== 'object' || !('feed' in data) || !Array.isArray(data.feed)) throw new InboxUpstreamError(502);
    for (const candidate of data.feed.slice(0, 50)) {
      if (!candidate || typeof candidate !== 'object') continue;
      const item = candidate as FeedItem;
      if (!isChannelUpdate(item)) continue;
      const did = item.post?.author?.did;
      if (typeof did !== 'string' || typeof item.post?.uri !== 'string') continue;
      if (!heads.has(did)) heads.set(did, item);
      if (!seen.has(did)) newAuthors.add(did);
    }
    stats.pages++;
    const next = 'cursor' in data && typeof data.cursor === 'string' ? data.cursor : undefined;
    if (next === cursor && next !== undefined) throw new InboxUpstreamError(502);
    cursor = next;
    if (!cursor || newAuthors.size >= input.targetUnique) break;
  }
  if (cursor && newAuthors.size < input.targetUnique && Date.now() >= deadlineAt) partial = true;
  if (!stats.pages && !heads.size) throw new InboxUpstreamError(504);
  return { feed: Array.from(heads.values()), cursor, unique: heads.size, ...(partial ? { partial: true } : {}) };
}
