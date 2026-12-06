/**
 * Copies Next's `*.external.js` runtime files from the installed `next`
 * package into `.next/standalone` (Next 16's standalone tracing omits them,
 * which breaks OpenNext's Cloudflare bundling with:
 *   Could not resolve "./lib/native-route.external"
 * Idempotent; no-ops when standalone output doesn't exist (plain `next build`
 * without OpenNext's config patch). Runs as part of `pnpm build`.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

function findNextDist(root) {
  const direct = join(root, "dist");
  if (existsSync(join(direct, "server", "next-server.js"))) return direct;
  return null;
}

function collect(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collect(full, out);
    else if (entry.endsWith(".external.js") || entry.startsWith("native-route")) out.push(full);
  }
  return out;
}

const cwd = process.cwd();
const srcRoot = join(cwd, "node_modules", "next");
const dstRoot = join(cwd, ".next", "standalone", "node_modules", "next");
if (!existsSync(srcRoot) || !existsSync(dstRoot)) {
  console.log("[copy-next-externals] standalone output not found — skipping.");
  process.exit(0);
}

const srcDist = findNextDist(realpathSync(srcRoot));
const dstDist = findNextDist(realpathSync(dstRoot));
if (!srcDist || !dstDist) {
  console.log("[copy-next-externals] next dist not found — skipping.");
  process.exit(0);
}

let copied = 0;
for (const file of collect(srcDist)) {
  const rel = relative(srcDist, file);
  const dest = join(dstDist, rel);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(file, dest);
  copied++;
}
console.log(`[copy-next-externals] copied ${copied} .external.js files into standalone.`);
