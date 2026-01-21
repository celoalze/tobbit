const cache = new Map<string, { value: any; expires: number }>();

export function set<T>(key: string, value: T, ttl: number): void {
  const expires = Date.now() + ttl;
  cache.set(key, { value, expires });
}

export function get<T>(key: string): T | null {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) {
    return entry.value as T;
  }
  if (entry) {
    cache.delete(key);
  }
  return null;
}

export function clear(): void {
  cache.clear();
}
