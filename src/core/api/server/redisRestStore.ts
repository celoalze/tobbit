import type { SharedCacheStore } from './requestCache.ts';

/** Redis REST adapter. Credentials are server-only; each command has a strict budget. */
export function createRedisRestStore(url: string | undefined, token: string | undefined): SharedCacheStore | undefined {
  if (!url || !token) return;
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('Invalid shared cache URL');
  const command = async (args: (string | number)[]): Promise<unknown> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 200);
    try {
      const response = await fetch(endpoint.toString(), { method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
      if (!response.ok) throw new Error('Shared cache unavailable');
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || 'error' in body || !('result' in body)) throw new Error('Invalid cache response');
      return body.result;
    } finally { clearTimeout(timer); }
  };
  return {
    get: async key => { const value = await command(['GET', key]); return typeof value === 'string' ? value : null; },
    set: async (key, value, ttlMs) => { await command(['SET', key, value, 'PX', ttlMs]); },
  };
}
