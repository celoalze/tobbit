export interface SharedCacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlMs: number): Promise<void>;
}
export class BackendBusyError extends Error {
  readonly status = 503;
  readonly retryAfter = '1';
  constructor() { super('Backend request capacity reached'); }
}
interface Entry { value: string; expiresAt: number }
export interface CacheStats { hits: number; misses: number; sharedHits: number; coalesced: number; rejected: number }
export interface RequestCacheOptions<T> {
  ttlMs: number; validate: (value: unknown) => value is T;
  shared?: SharedCacheStore; maxEntries?: number; maxPending?: number; maxChars?: number;
  shouldCache?: (value: T) => boolean;
}

/** Bounded per-instance memory + single flight. Shared storage is an optional second tier. */
export class RequestCache<T> {
  private entries = new Map<string, Entry>();
  private pending = new Map<string, Promise<{ value: T; source: string }>>();
  private chars = 0;
  private counters: CacheStats = { hits: 0, misses: 0, sharedHits: 0, coalesced: 0, rejected: 0 };
  private readonly options: RequestCacheOptions<T>;
  constructor(options: RequestCacheOptions<T>) { this.options = options; }
  getStats() { return { ...this.counters, entries: this.entries.size, pending: this.pending.size, chars: this.chars }; }
  clear() { this.entries.clear(); this.chars = 0; }
  private remove(key: string) {
    const entry = this.entries.get(key);
    if (entry) this.chars -= entry.value.length;
    this.entries.delete(key);
  }
  private read(raw: string): { value: T; expiresAt: number } | undefined {
    try {
      const entry: unknown = JSON.parse(raw);
      if (!entry || typeof entry !== 'object') return;
      const data = entry as { value?: unknown; expiresAt?: unknown };
      if (typeof data.expiresAt !== 'number' || data.expiresAt <= Date.now() || !this.options.validate(data.value)) return;
      return { value: data.value, expiresAt: data.expiresAt };
    } catch { return; }
  }
  private put(key: string, entry: Entry) {
    const maxChars = this.options.maxChars ?? 4000000;
    if (entry.value.length > Math.min(maxChars, 1000000)) return;
    this.remove(key);
    while (this.entries.size >= (this.options.maxEntries ?? 256) || this.chars + entry.value.length > maxChars) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.remove(oldest);
    }
    this.entries.set(key, entry); this.chars += entry.value.length;
  }
  async get(key: string, load: () => Promise<T>): Promise<{ value: T; source: string }> {
    const local = this.entries.get(key);
    if (local && local.expiresAt > Date.now()) {
      const decoded = this.read(local.value);
      if (decoded) {
        this.entries.delete(key); this.entries.set(key, local);
        this.counters.hits++; return { value: decoded.value, source: 'memory' };
      }
    }
    if (local) this.remove(key);
    const current = this.pending.get(key);
    if (current) { this.counters.coalesced++; const result = await current; return { ...result, source: 'coalesced' }; }
    if (this.pending.size >= (this.options.maxPending ?? 64)) { this.counters.rejected++; throw new BackendBusyError(); }
    const pending = Promise.resolve().then(async () => {
      if (this.options.shared) {
        try {
          const raw = await this.options.shared.get(key);
          const entry = raw && raw.length <= 1000000 ? this.read(raw) : undefined;
          if (entry && raw) {
            this.put(key, { value: raw, expiresAt: entry.expiresAt });
            this.counters.sharedHits++; return { value: entry.value, source: 'shared' };
          }
        } catch { /* Cache availability is not required for correctness. */ }
      }
      this.counters.misses++;
      const value = await load();
      const expiresAt = Date.now() + this.options.ttlMs;
      const raw = JSON.stringify({ value, expiresAt });
      if (raw.length <= 1000000 && (this.options.shouldCache?.(value) ?? true)) {
        this.put(key, { value: raw, expiresAt });
        if (this.options.shared) {
          try { await this.options.shared.set(key, raw, this.options.ttlMs); } catch { /* fail open */ }
        }
      }
      return { value, source: 'upstream' };
    }).finally(() => { this.pending.delete(key); });
    this.pending.set(key, pending);
    return pending;
  }
}
