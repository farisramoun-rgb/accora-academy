/**
 * Runs `opennextjs-cloudflare build` with the `sharp` package temporarily
 * moved aside: sharp's native addon cannot bundle for Workers (and this app
 * never uses next/image, so the lazy require('sharp') in Next's image
 * optimizer is never exercised). Restores the directories afterwards.
 *
 * It then populates the Workers static-assets incremental cache. OpenNext writes prerendered
 * output to `.open-next/cache/<buildId>/...`, and `staticAssetsIncrementalCache`
 * (open-next.config.ts) reads it from the `ASSETS` binding at `cdn-cgi/_next_cache/<buildId>/...`.
 * Without this copy, every page would be re-rendered per request, which cannot fit the Workers
 * free plan's 10 ms CPU budget. (The CLI's `populateCache` command does the same copy, but it
 * starts a local workerd first, which is unusable on this machine — this is the same operation
 * with no runtime dependency.)
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync, cpSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pnpmDir = join(process.cwd(), "node_modules", ".pnpm");
const moved = [];

if (existsSync(pnpmDir)) {
  for (const entry of readdirSync(pnpmDir)) {
    if (/^sharp@|^@img\+sharp/.test(entry) && !entry.endsWith(".bak-opennext")) {
      const from = join(pnpmDir, entry);
      const to = `${from}.bak-opennext`;
      renameSync(from, to);
      moved.push({ from, to });
    }
  }
}
if (moved.length) console.log(`[build-cloudflare] moved aside ${moved.length} sharp package(s).`);

let exitCode = 0;
try {
  // shell:true — pnpm itself is a .cmd shim on Windows; the command contains
  // no user-controlled paths, so no quoting concerns.
  execFileSync("pnpm exec opennextjs-cloudflare build", { shell: true, stdio: "inherit" });
} catch (error) {
  exitCode = typeof error.status === "number" ? error.status : 1;
} finally {
  for (const { from, to } of moved) {
    if (existsSync(to)) renameSync(to, from);
  }
  if (moved.length) console.log("[build-cloudflare] sharp package(s) restored.");
}

if (exitCode === 0) {
  // Hashed build assets (/_next/static/*) are content-addressed: their URL changes whenever the
  // content does, so browsers may cache them forever. Without this file the assets binding serves
  // them with `max-age=0, must-revalidate`, which forces every navigation to revalidate ~20 files
  // before anything renders.
  const headersPath = join(process.cwd(), ".open-next", "assets", "_headers");
  writeFileSync(
    headersPath,
    "/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n" +
      // Logos are fixed-path (not content-addressed), so no immutable/far-future caching: a short
      // TTL only removes the per-navigation browser revalidation (they are already CF-Cache HITs
      // at the edge under max-age=0) and bounds how long a changed logo can stay stale.
      "/logo.png\n  Cache-Control: public, max-age=3600\n" +
      "/logo-mark.png\n  Cache-Control: public, max-age=3600\n"
  );
  console.log("[build-cloudflare] wrote immutable-cache _headers for /_next/static/* and 1h logo cache.");

  const cacheDir = join(process.cwd(), ".open-next", "cache");
  const assetsCacheDir = join(process.cwd(), ".open-next", "assets", "cdn-cgi", "_next_cache");
  if (existsSync(cacheDir)) {
    rmSync(assetsCacheDir, { recursive: true, force: true });
    cpSync(cacheDir, assetsCacheDir, { recursive: true });
    const entries = readdirSync(assetsCacheDir);
    console.log(`[build-cloudflare] populated static-assets cache (${entries.length} build id dir(s)).`);
  } else {
    console.warn("[build-cloudflare] no .open-next/cache found — prerendered pages will not be cached.");
  }
}

process.exit(exitCode);
