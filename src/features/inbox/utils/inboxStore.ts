import type { AppBskyFeedDefs } from '@atproto/api';

/**
 * Single-writer store do inbox RSS (canal = perfil).
 *
 * Contratos:
 * - UMA entrada por DID de atividade (autor do post, ou repostador).
 * - ingest() é idempotente: só troca se o item for mais novo (effective time).
 * - NUNCA limpa sozinho: reset() só é chamado em troca de identidade do feed
 *   (tipo/autor/conta). Limpezas em "data atualizou" foram a causa do bug onde
 *   pull-to-refresh apagava canais RSS até o próximo bootstrap.
 * - removeExcept() reconcilia unfollows: evict DIDs fora do bootstrap e fora
 *   das páginas recentes de timeline.
 *
 * Puro (sem React) para ser unit-testável — é o coração do core do app.
 */

export function isThreadReplyItem(item: AppBskyFeedDefs.FeedViewPost): boolean {
  return !!item?.reply || !!((item?.post?.record as any)?.reply);
}

/**
 * Check estrutural local (sem importar @atproto/api em runtime — ESM puro
 * quebra jest/node fora do Metro; mesmo padrão de api/inbox.ts).
 */
export function isReasonRepost(reason: unknown): boolean {
  const t = (reason as any)?.$type ?? '';
  return t === 'app.bsky.feed.defs#reasonRepost' || (typeof t === 'string' && t.endsWith('#reasonRepost'));
}

export function isRepostActivity(item: AppBskyFeedDefs.FeedViewPost): boolean {
  return isReasonRepost(item?.reason) && !isThreadReplyItem(item);
}

/** DID do "canal": repostador no caso de repost, autor caso contrário. */
export function activityAuthorDid(item: AppBskyFeedDefs.FeedViewPost): string | null {
  try {
    if (isRepostActivity(item)) return (item.reason as any)?.by?.did ?? null;
    return item?.post?.author?.did ?? null;
  } catch {
    return null;
  }
}

/** Tempo efetivo da atividade (repost usa indexedAt do reason). Nunca NaN. */
export function effectiveTimeMs(item: AppBskyFeedDefs.FeedViewPost): number {
  try {
    if (isReasonRepost(item?.reason)) {
      const t = Date.parse((item.reason as any)?.indexedAt ?? '');
      if (Number.isFinite(t)) return t;
    }
    const t = Date.parse(item?.post?.indexedAt ?? '');
    return Number.isFinite(t) ? t : 0;
  } catch {
    return 0;
  }
}

export function isSkeletonItem(item: unknown): boolean {
  return !!(item as any)?._isSkeleton;
}

export class InboxStore {
  private map = new Map<string, AppBskyFeedDefs.FeedViewPost>();

  /** Ingere itens; retorna se algo mudou + quantos canais novos apareceram. */
  ingest(items: AppBskyFeedDefs.FeedViewPost[] | undefined | null): { changed: boolean; newAuthors: number } {
    if (!items?.length) return { changed: false, newAuthors: 0 };
    let changed = false;
    let newAuthors = 0;
    for (const item of items) {
      if (!item || isSkeletonItem(item)) continue;
      const did = activityAuthorDid(item);
      if (!did) continue;
      const current = this.map.get(did);
      if (!current) {
        this.map.set(did, item);
        changed = true;
        newAuthors += 1;
        continue;
      }
      if (effectiveTimeMs(item) > effectiveTimeMs(current)) {
        this.map.set(did, item);
        changed = true;
      }
    }
    return { changed, newAuthors };
  }

  /**
   * Evict reconciliatório (unfollow / limpeza): mantém só DIDs no conjunto
   * `keep` (bootstrap + autores das páginas recentes). Retorna se mudou.
   */
  removeExcept(keep: Set<string>): boolean {
    let changed = false;
    for (const did of Array.from(this.map.keys())) {
      if (!keep.has(did)) {
        this.map.delete(did);
        changed = true;
      }
    }
    return changed;
  }

  reset(): void {
    this.map.clear();
  }

  size(): number {
    return this.map.size;
  }

  dids(): string[] {
    return Array.from(this.map.keys());
  }

  has(did: string): boolean {
    return this.map.has(did);
  }

  get(did: string): AppBskyFeedDefs.FeedViewPost | undefined {
    return this.map.get(did);
  }

  /** Snapshot ordenado (mais recente primeiro) para a FlashList. */
  snapshot(): AppBskyFeedDefs.FeedViewPost[] {
    return Array.from(this.map.values()).sort((a, b) => effectiveTimeMs(b) - effectiveTimeMs(a));
  }
}
