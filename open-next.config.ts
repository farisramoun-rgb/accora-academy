import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Workers free-tier CPU policy
 * ---------------------------
 * OpenNext's incremental cache defaults to `dummy`, which means *no cache at all*: every visit to
 * a prerendered page re-renders it in the Worker. That is fine on Workers Paid (30 s of CPU per
 * request) but impossible on the free plan (10 ms) — a single Next.js page render costs far more
 * than that, so pages were dying with 1102/503 (CPU exceeded) and, when the render threw instead,
 * OpenNext's "Internal Server Error".
 *
 * The app has no ISR and no revalidation — every page is fully static at build time. That is
 * exactly the case `staticAssetsIncrementalCache` exists for: it reads prerendered output straight
 * from the `ASSETS` binding (a read-only cache), so Cloudflare serves those pages with essentially
 * no Worker CPU. scripts/build-cloudflare.mjs copies `.open-next/cache` into
 * `.open-next/assets/cdn-cgi/_next_cache` so the entries ship with the deployment.
 *
 * Do not switch this to R2/KV: those are read-write caches meant for revalidation, and they would
 * add a network round-trip (and a binding) to every page load for no benefit here.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
