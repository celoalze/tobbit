import { createHash } from 'node:crypto';
import { RequestCache } from '../src/core/api/server/requestCache.ts';
import { createRedisRestStore } from '../src/core/api/server/redisRestStore.ts';
import { fetchInboxPage, isInboxPage, InboxUpstreamError, type InboxPage } from '../src/features/inbox/server/inboxService.ts';
import type { SharedCacheStore } from '../src/core/api/server/requestCache.ts';

export interface InboxRequest { method?: string; body: unknown; headers: Record<string, string | string[] | undefined> }
export interface InboxResponse { status(code: number): InboxResponse; setHeader(name: string, value: string): void; json(value: unknown): void }

export function isAllowedPdsUrl(raw: unknown): boolean {
  if (typeof raw !== 'string' || raw.length > 256) return false;
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return false;
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
  if (host.includes(':')) return false; // literal IPv6 is not a PDS hostname
  return !/^(127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host);
}

export function createInboxHandler(shared?: SharedCacheStore) {
  const cache = new RequestCache<InboxPage>({ ttlMs: 10000, validate: isInboxPage, shared,
    shouldCache: page => !page.partial });
  const cooldowns = new Map<string, number>();
  const handler = async (req: InboxRequest, res: InboxResponse) => {
    const started = Date.now();
    const stats = { calls: 0, pages: 0, durationMs: 0 };
    const timing = (source: string) => {
      res.setHeader('Server-Timing', `app;dur=${Date.now() - started}, upstream;dur=${stats.durationMs}, cache;desc="${source}"`);
      res.setHeader('X-Tobbit-Upstream-Calls', String(stats.calls));
      res.setHeader('X-Tobbit-Cache', source);
    };
    if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid body');
      body = parsed as Record<string, unknown>;
    } catch { res.status(400).json({ error: 'Invalid request body' }); return; }
    const auth = req.headers.authorization;
    const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : body.accessJwt;
    const target = Number(body.targetUnique ?? 40);
    if (typeof token !== 'string' || !token || token.length > 8192 || !isAllowedPdsUrl(body.pdsUrl) || !Number.isFinite(target) ||
        (body.cursor !== undefined && (typeof body.cursor !== 'string' || body.cursor.length > 2048))) {
      res.status(400).json({ error: 'Invalid inbox request' }); return;
    }
    const pdsUrl = new URL(String(body.pdsUrl)).origin;
    const targetUnique = Math.max(1, Math.min(200, Math.floor(target)));
    const cursor = body.cursor as string | undefined;
    const seenAuthors = Array.isArray(body.seenAuthors) ? Array.from(new Set(body.seenAuthors.filter(
      (did: unknown): did is string => typeof did === 'string' && did.length <= 256).slice(0, 2000))).sort() : [];
    // Cache keys contain a digest, never credentials. Viewer-dependent results never cross sessions.
    const scope = createHash('sha256').update(JSON.stringify([pdsUrl, token])).digest('hex');
    const key = 'tobbit:inbox:v3:' + createHash('sha256').update(JSON.stringify([scope, cursor, targetUnique, seenAuthors])).digest('hex');
    const retryAt = cooldowns.get(scope) ?? 0;
    if (retryAt > Date.now()) {
      res.setHeader('Retry-After', String(Math.ceil((retryAt - Date.now()) / 1000)));
      timing('cooldown'); res.status(429).json({ error: 'Upstream rate limited' }); return;
    }
    try {
      const result = await cache.get(key, () => fetchInboxPage({ accessJwt: token, pdsUrl, cursor, targetUnique, seenAuthors }, started + 2000, stats));
      timing(result.source);
      res.setHeader('Cache-Control', 'private, max-age=10');
      res.status(200).json(result.value);
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' ? error.status : 502;
      const retry = error && typeof error === 'object' && 'retryAfter' in error && typeof error.retryAfter === 'string' ? error.retryAfter : undefined;
      if (retry) res.setHeader('Retry-After', retry);
      if (status === 429) {
        const seconds = retry && Number.isFinite(Number(retry)) ? Number(retry) : 1;
        const date = retry ? Date.parse(retry) : NaN;
        const ms = Number.isFinite(date) && !Number.isFinite(Number(retry)) ? Math.max(1000, date - Date.now()) : Math.max(1000, seconds * 1000);
        if (cooldowns.size >= 256) cooldowns.delete(cooldowns.keys().next().value ?? '');
        cooldowns.set(scope, Date.now() + ms);
      }
      timing('error');
      res.status(status).json({ error: error instanceof InboxUpstreamError ? 'Upstream unavailable' : 'Backend unavailable' });
    }
  };
  return { handler, getStats: () => cache.getStats() };
}
let shared: SharedCacheStore | undefined;
try { shared = createRedisRestStore(process.env.TOBBIT_CACHE_REST_URL, process.env.TOBBIT_CACHE_REST_TOKEN); } catch { /* Invalid optional config falls back to bounded local cache. */ }
export default createInboxHandler(shared).handler;
