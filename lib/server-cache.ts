/**
 * Tiny per-isolate cache for expensive read paths.
 *
 * Cloudflare Workers gives the free plan 10 ms of CPU per request, and a Next.js API route that
 * fans out into a handful of Prisma queries can blow through that on its own. Isolates are reused
 * across requests, so memoising a response for a short window turns most repeat reads into a JSON
 * serialisation and nothing else. TTLs are deliberately short (seconds) and every entry is keyed by
 * user id, so no request can ever observe another user's data.
 *
 * This is a *performance* cache, not a source of truth: callers must invalidate explicitly after a
 * mutation when stale data would be visibly wrong (see `invalidateServerCache`).
 */

interface Entry {
  value: unknown;
  expiresAt: number;
}

const MAX_ENTRIES = 2000;
const store = new Map<string, Entry>();

export function getServerCache<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setServerCache<T>(key: string, value: T, ttlMs: number): void {
  if (store.size >= MAX_ENTRIES) {
    // Cheap eviction: drop the oldest insertion (Map preserves order). Good enough for a
    // short-lived performance cache.
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/** Remove every entry whose key starts with `prefix` — used after a write that changes a cached
 *  payload (e.g. `invalidateServerCache("dashboard:" + userId)`). */
export function invalidateServerCache(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/** Read-through helper: return the cached value, or compute + cache it. */
export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>
): Promise<T> {
  const cached = getServerCache<T>(key);
  if (cached !== undefined) return cached;
  const value = await compute();
  setServerCache(key, value, ttlMs);
  return value;
}
