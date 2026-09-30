import type { AppBskyFeedDefs } from '@atproto/api';
import {
  InboxStore,
  activityAuthorDid,
  effectiveTimeMs,
  isRepostActivity,
  isThreadReplyItem,
} from './inboxStore';

const post = (did: string, indexedAt: string, extra?: Partial<AppBskyFeedDefs.FeedViewPost>): AppBskyFeedDefs.FeedViewPost =>
  ({
    post: {
      uri: `at://${did}/app.bsky.feed.post/${indexedAt}`,
      cid: 'cid',
      author: { did, handle: `${did}.test` },
      record: { text: 'hi' },
      indexedAt,
    } as any,
    ...extra,
  } as AppBskyFeedDefs.FeedViewPost);

const repostOf = (postDid: string, postAt: string, byDid: string, repostAt: string) =>
  post(postDid, postAt, {
    reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: { did: byDid }, indexedAt: repostAt } as any,
  });

describe('inboxStore', () => {
  it('ingere 1 por DID e ordena por tempo desc', () => {
    const s = new InboxStore();
    s.ingest([post('did:a', '2026-01-01T00:00:00Z'), post('did:b', '2026-06-01T00:00:00Z')]);
    const snap = s.snapshot();
    expect(snap).toHaveLength(2);
    expect((snap[0].post.author as any).did).toBe('did:b');
  });

  it('ignora item mais antigo do mesmo canal, troca pelo mais novo', () => {
    const s = new InboxStore();
    s.ingest([post('did:a', '2026-06-01T00:00:00Z')]);
    const r1 = s.ingest([post('did:a', '2026-01-01T00:00:00Z')]);
    expect(r1.changed).toBe(false);
    const r2 = s.ingest([post('did:a', '2026-07-01T00:00:00Z')]);
    expect(r2.changed).toBe(true);
    expect(s.snapshot()[0].post.indexedAt).toBe('2026-07-01T00:00:00Z');
  });

  it('repost é canal do repostador, com tempo do reason', () => {
    const item = repostOf('did:a', '2026-01-01T00:00:00Z', 'did:b', '2026-08-01T00:00:00Z');
    expect(isRepostActivity(item)).toBe(true);
    expect(activityAuthorDid(item)).toBe('did:b');
    expect(effectiveTimeMs(item)).toBe(Date.parse('2026-08-01T00:00:00Z'));
    const s = new InboxStore();
    s.ingest([item]);
    expect(s.has('did:b')).toBe(true);
    expect(s.has('did:a')).toBe(false);
  });

  it('repost de reply não conta como atividade (é filtrado antes, mas não quebra)', () => {
    const item = repostOf('did:a', '2026-01-01T00:00:00Z', 'did:b', '2026-08-01T00:00:00Z');
    (item as any).reply = {};
    expect(isRepostActivity(item)).toBe(false);
    expect(isThreadReplyItem(item)).toBe(true);
  });

  it('ingest é idempotente (re-ingestão de páginas não duplica nem limpa)', () => {
    const s = new InboxStore();
    const items = [post('did:a', '2026-06-01T00:00:00Z'), post('did:b', '2026-06-02T00:00:00Z')];
    s.ingest(items);
    const r = s.ingest(items);
    expect(r.changed).toBe(false);
    expect(r.newAuthors).toBe(0);
    expect(s.size()).toBe(2);
  });

  it('removeExcept evicta unfollows, mantém bootstrap+recentes', () => {
    const s = new InboxStore();
    s.ingest([
      post('did:a', '2026-06-01T00:00:00Z'),
      post('did:gone', '2026-06-01T00:00:00Z'),
    ]);
    const changed = s.removeExcept(new Set(['did:a']));
    expect(changed).toBe(true);
    expect(s.has('did:gone')).toBe(false);
    expect(s.has('did:a')).toBe(true);
  });

  it('timestamps inválidos não quebram ordenação (viram 0)', () => {
    expect(effectiveTimeMs(post('did:a', 'not-a-date'))).toBe(0);
    const s = new InboxStore();
    s.ingest([post('did:a', 'not-a-date'), post('did:b', '2026-06-01T00:00:00Z')]);
    expect(s.snapshot()[0].post.author.did).toBe('did:b');
  });

  it('reset limpa tudo (só em troca de identidade do feed)', () => {
    const s = new InboxStore();
    s.ingest([post('did:a', '2026-06-01T00:00:00Z')]);
    s.reset();
    expect(s.size()).toBe(0);
  });
});
