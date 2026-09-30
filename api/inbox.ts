import type { VercelRequest, VercelResponse } from '@vercel/node';

const FETCH_LIMIT = 50;
const TARGET_UNIQUE_DEFAULT = 40;
const MAX_PAGES_PER_REQUEST = 4;
const MAX_RUNTIME_MS = 2000;
const MAX_SEEN_AUTHORS = 2000;
const CACHE_MAX_AGE_SECONDS = 10;

type FeedItem = {
    post?: {
        uri?: string;
        author?: { did?: string };
        record?: { reply?: unknown; embed?: { $type?: string } };
        embed?: { $type?: string };
    };
    reason?: { $type?: string; by?: { did?: string } };
    reply?: unknown;
};

const isReasonRepost = (item: FeedItem): boolean => {
    const t = item?.reason?.$type || '';
    return t === 'app.bsky.feed.defs#reasonRepost' || t.endsWith('#reasonRepost');
};

const isSupportedPostView = (post: FeedItem['post']): boolean => {
    if (!post) return false;
    const record = post.record as any;
    const embed = post.embed ?? record?.embed;
    const type = embed?.$type;

    if (!embed) return true;
    if (type === 'app.bsky.embed.record#view' || type === 'app.bsky.embed.recordWithMedia#view') return false;
    if (type === 'app.bsky.embed.external#view') return true;
    if (type === 'app.bsky.embed.images#view') return true;
    if (type === 'app.bsky.embed.video#view') return true;
    return false;
};

const isSupportedFeedItem = (item: FeedItem, hideReposts: boolean): boolean => {
    const record = item?.post?.record as any;
    const isReply = !!item?.reply || !!record?.reply;
    const repost = isReasonRepost(item);
    const isRepostOfReply = repost && !!record?.reply;
    if (isReply || isRepostOfReply) return false;
    if (hideReposts && repost) return false;
    return isSupportedPostView(item.post);
};

/**
 * O BFF faz fetch no pdsUrl enviado pelo client — sem guarda, vira proxy
 * aberto (SSRF: file://, localhost, metadata cloud 169.254.x). Só PDS
 * públicos https, sem host privado/link-local.
 */
export function isAllowedPdsUrl(raw: unknown): boolean {
    if (typeof raw !== 'string' || raw.length > 256) return false;
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return false;
    }
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.localhost')) return false;
    if (host === '[::1]' || host === '::1') return false;
    if (/^127\./.test(host) || /^0\./.test(host)) return false;
    if (/^10\./.test(host) || /^192\.168\./.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    if (/^169\.254\./.test(host) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return false;
    return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    // Auth via header (não loga em APM como body). Mantém body como fallback legado.
    const headerAuth = (req.headers?.authorization as string | undefined) ?? '';
    const bearerJwt = headerAuth.startsWith('Bearer ') ? headerAuth.slice(7) : undefined;
    const accessJwt = bearerJwt ?? (body?.accessJwt as string | undefined);
    const pdsUrl = body?.pdsUrl as string | undefined;
    const cursor = body?.cursor as string | undefined;
    const targetUnique = Math.max(1, Math.min(200, Number(body?.targetUnique ?? TARGET_UNIQUE_DEFAULT)));
    const hideReposts = !!body?.hideReposts;
    const seenAuthorsRaw = Array.isArray(body?.seenAuthors) ? body.seenAuthors : [];

    if (!accessJwt || !pdsUrl) {
        res.status(400).json({ error: 'Missing accessJwt or pdsUrl' });
        return;
    }

    if (!isAllowedPdsUrl(pdsUrl)) {
        res.status(400).json({ error: 'Invalid pdsUrl' });
        return;
    }

    const seenAuthors = new Set<string>(
        seenAuthorsRaw
            .filter((did: unknown) => typeof did === 'string')
            .slice(0, MAX_SEEN_AUTHORS)
    );

    let pageCursor: string | undefined = cursor;
    let pagesFetched = 0;
    const startedAt = Date.now();
    const accumulated: FeedItem[] = [];
    const newlySeenAuthors = new Set<string>();

    while (pagesFetched < MAX_PAGES_PER_REQUEST && Date.now() - startedAt < MAX_RUNTIME_MS) {
        const params = new URLSearchParams();
        params.set('limit', String(FETCH_LIMIT));
        if (pageCursor) params.set('cursor', pageCursor);
        const url = `${pdsUrl.replace(/\/$/, '')}/xrpc/app.bsky.feed.getTimeline?${params.toString()}`;

        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${accessJwt}`,
            },
        });

        if (!response.ok) {
            const text = await response.text();
            res.status(response.status).json({ error: 'Upstream error', details: text });
            return;
        }

        const data = await response.json();
        const feed: FeedItem[] = Array.isArray(data?.feed) ? data.feed : [];
        for (const item of feed) {
            if (!isSupportedFeedItem(item, hideReposts)) continue;
            accumulated.push(item);
            const isRepost = isReasonRepost(item);
            const activityAuthorDid = isRepost ? item?.reason?.by?.did : item?.post?.author?.did;
            if (activityAuthorDid && !seenAuthors.has(activityAuthorDid)) {
                newlySeenAuthors.add(activityAuthorDid);
            }
        }

        pagesFetched += 1;
        pageCursor = data?.cursor;
        if (!pageCursor) break;
        if (newlySeenAuthors.size >= targetUnique) break;
    }

    res.setHeader('Cache-Control', `private, max-age=${CACHE_MAX_AGE_SECONDS}, stale-while-revalidate=60`);
    // RSS: retorna heads leves. Client hidrata perfil/post via cache. ~10x menos bytes.
    const heads = new Map<string, FeedItem>();
    for (const item of accumulated) {
        const isRepost = isReasonRepost(item);
        const did = isRepost ? item?.reason?.by?.did : item?.post?.author?.did;
        if (did && !heads.has(did)) heads.set(did, item);
    }
    res.status(200).json({ feed: Array.from(heads.values()), cursor: pageCursor, unique: heads.size });
}
