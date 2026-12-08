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
 * `withServerCache` also retries the compute once after a short backoff: Neon HTTP fetches fail
 * in brief bursts (observed live as intermittent 1101s), and an immediate retry usually lands
 * inside the same burst. Failures are never cached.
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
  // Best-effort colo cache population; the awaited path is withServerCache below.
  void cacheApiPut(key, value, ttlMs).catch(() => undefined);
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

/** Synthetic origin used only as a cache key inside this Worker — never fetched over the network. */
function cacheApiRequest(key: string): Request {
  return new Request(`https://accora-cache.internal/${encodeURIComponent(key)}`);
}

function cacheApiStore(): Cache | undefined {
  if (typeof caches === "undefined") return undefined;
  return (caches as unknown as { default?: Cache }).default;
}

export async function cacheApiGet<T>(key: string): Promise<T | undefined> {
  const store = cacheApiStore();
  if (!store) return undefined;
  try {
    const hit = await store.match(cacheApiRequest(key));
    if (!hit) return undefined;
    return (await hit.json()) as T;
  } catch {
    return undefined;
  }
}

export async function cacheApiPut(key: string, value: unknown, ttlMs: number): Promise<void> {
  try {
    const store = cacheApiStore();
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
    const store = cacheApiStore();
    if (!store) return;
    await store.delete(cacheApiRequest(key));
  } catch {
    // Best-effort (see cacheApiPut).
  }
}

/** Read-through helper: Map → colo cache → compute (with one backed-off retry), caching at
 *  every layer it populated. Concurrent misses for the same key share one compute
 *  (single-flight) — without this, a burst of simultaneous users stampedes the database with
 *  duplicate fan-outs and the Neon pooler rejects fetches in waves. */
const inflight = new Map<string, Promise<unknown>>();

export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>
): Promise<T> {
  const cached = getServerCache<T>(key);
  if (cached !== undefined) return cached;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = (async () => {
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
    // Fire-and-forget: populating layer 2 must not add latency (or failure modes) to this request.
    void cacheApiPut(key, value, ttlMs);
    return value;
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}
