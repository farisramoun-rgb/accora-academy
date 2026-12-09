/**
 * Two-layer per-response cache for expensive read paths.
 *
 * Layer 1 is a per-isolate Map (synchronous, preserves JS values including Dates).
 * Layer 2 is Cloudflare's Cache API (per colo): values survive isolate churn — at this app's
 * traffic level most requests land on a fresh isolate, so a Map alone almost never hits twice
 * and every cold request used to re-run its full Neon query fan-out. Cache-API entries are
 * JSON, so Dates come back as strings on a layer-2 hit; every consumer of this module returns
 * JSON to the browser, where that distinction does not exist.
 *
 * Workers free-tier context: 10 ms CPU and 50 subrequests per invocation. A cache miss on the
 * dashboard-class routes costs ~10-25 Neon fetches; a layer-2 hit costs one subrequest and no
 * database round-trip. TTLs are deliberately short (15-60 s) and keys are per-user wherever the
 * payload is, so no request can ever observe another user's data. This is a *performance* cache,
 * not a source of truth: write paths invalidate explicitly (see `invalidateServerCache`), and
 * cross-isolate entries simply expire within their TTL.
 *
 * `withServerCache` also retries the compute after two short backoffs, because Neon HTTP fetches
 * fail in brief bursts. Failures are never cached.
 *
 * Never store a *promise* in module scope and await it from a later request: the Workers runtime
 * cannot settle a promise whose creating request has ended, so one aborted request poisons the
 * isolate with "This promise was created by a request that has since ended". Cache settled values
 * (like the Map above), never in-flight work.
 *
 * Outside Workers (local Node dev) `caches` is undefined and layer 2 is a no-op.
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
  // Layer 1 only. Layer-2 writes are explicit (and awaited) at the call sites that have a value
  // worth sharing across isolates — see `withServerCache`, `cacheApiPut`. Keeping a fire-and-forget
  // put here meant the write was frequently cancelled when the response completed.
}

/** Remove every entry whose key starts with `prefix` — used after a write that changes a cached
 *  payload (e.g. `invalidateServerCache("dashboard:" + userId)`). Also deletes the same keys
 *  from the colo cache when this isolate knows them; entries written by other isolates expire
 *  within their TTL. */
export function invalidateServerCache(prefix: string): void {
  const removed: string[] = [];
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
      removed.push(key);
    }
  }
  if (removed.length > 0) {
    void Promise.allSettled(removed.map((key) => cacheApiDelete(key)));
  }
}

// --- Layer 2: Cloudflare Cache API (per colo) ---

/**
 * Cache-key URL. A synthetic host is intentional: it is only ever used as a key, never fetched.
 * This mirrors `@opennextjs/cloudflare`'s own regional cache (`caches.open("incremental-cache")`
 * + `http://cache.local/...`). The previous implementation put these entries in `caches.default`,
 * which is the zone's *public CDN* cache: keys there must be real zone URLs, so every put was
 * dropped — and if it had worked, user payloads would have been reachable at the key URL.
 */
const CACHE_NAME = "accora-server-cache";

function cacheApiRequest(key: string): Request {
  return new Request(`http://cache.local/server-cache/${encodeURIComponent(key)}`);
}

let namedCache: Cache | undefined;

async function cacheApiStore(): Promise<Cache | undefined> {
  if (typeof caches === "undefined") return undefined;
  // `caches.open` returns a handle to a namespace that is separate from the public CDN cache.
  // Await BEFORE memoising: storing the `caches.open()` *promise* would tie it to the first
  // request that touched it. When that request ends before the promise settles, every later
  // request in the isolate awaits a promise that can never settle and the runtime throws
  // "This promise was created by a request that has since ended" — observed live as 1101s on
  // every authed route. OpenNext's own regional cache resolves first and stores the Cache
  // instance for the same reason. Two concurrent first calls may both open; that is harmless.
  if (namedCache) return namedCache;
  namedCache = await caches.open(CACHE_NAME);
  return namedCache;
}

export async function cacheApiGet<T>(key: string): Promise<T | undefined> {
  try {
    const store = await cacheApiStore();
    if (!store) return undefined;
    const hit = await store.match(cacheApiRequest(key));
    if (!hit) return undefined;
    return (await hit.json()) as T;
  } catch {
    return undefined;
  }
}

export async function cacheApiPut(key: string, value: unknown, ttlMs: number): Promise<void> {
  try {
    const store = await cacheApiStore();
    if (!store) return;
    await store.put(
      cacheApiRequest(key),
      new Response(JSON.stringify(value), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${Math.max(1, Math.ceil(ttlMs / 1000))}`,
        },
      })
    );
  } catch {
    // Cache population must never break a request — a missed put just means a later recompute.
  }
}

export async function cacheApiDelete(key: string): Promise<void> {
  try {
    const store = await cacheApiStore();
    if (!store) return;
    await store.delete(cacheApiRequest(key));
  } catch {
    // Best-effort (see cacheApiPut).
  }
}

/** Read-through helper: Map → colo cache → compute (with two backed-off retries), caching at
 *  every layer it populated.
 *
 *  There is deliberately NO cross-request single-flight map here. Deduplicating a compute by
 *  handing one request's promise to another looks tempting, but the runtime cannot settle a
 *  promise whose creating request has ended; under a burst (or a client abort) the second
 *  request then throws "This promise was created by a request that has since ended", which is
 *  exactly the 1101 seen under load. The Map above caches settled *values* only, and the Neon
 *  semaphore keeps the resulting duplicate computes from overrunning the database. */
export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>
): Promise<T> {
  const cached = getServerCache<T>(key);
  if (cached !== undefined) return cached;

  const colo = await cacheApiGet<T>(key);
  if (colo !== undefined) {
    setServerCache(key, colo, ttlMs);
    return colo;
  }

  let value!: T;
  try {
    value = await compute();
  } catch (firstError) {
    // Two backed-off retries: burst rejections can outlast a single 350 ms pause.
    const delays = [350, 1500];
    let lastError = firstError;
    for (const delayMs of delays) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      try {
        value = await compute();
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError !== undefined) throw lastError;
  }
  setServerCache(key, value, ttlMs);
  // Awaited on purpose: a fire-and-forget put can be cancelled once the response is sent, which
  // is exactly why layer 2 used to stay empty. The put is a local colo write, not a subrequest.
  await cacheApiPut(key, value, ttlMs);
  return value;
}
