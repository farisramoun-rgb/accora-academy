/**
 * Local Windows patches for the installed OpenNext packages (run after
 * `pnpm install`; also wired via the `prepare` script). No-ops gracefully
 * when the target files/snippets are absent (e.g. fresh Linux/macOS install
 * in CI, where the junction branch is never taken but the sharp external is
 * still desirable).
 *
 * 1) copyTracedFiles: recreating pnpm symlinks needs symlink privilege on
 *    Windows (EPERM). Use absolute-target junctions there instead.
 * 2) createServerBundle: mark `sharp` external — its native addon cannot run
 *    on Workers, and this app does not use next/image optimization.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pnpmDir = join(process.cwd(), "node_modules", ".pnpm");
if (!existsSync(pnpmDir)) process.exit(0);

function findFile(prefix, suffix) {
  for (const entry of readdirSync(pnpmDir)) {
    if (!entry.startsWith(prefix)) continue;
    const candidate = join(pnpmDir, entry, "node_modules", ...suffix);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

let patched = 0;

// 1) copyTracedFiles junction fallback (Windows only at runtime).
const traced = findFile("@opennextjs+aws@", ["@opennextjs", "aws", "dist", "build", "copyTracedFiles.js"]);
if (traced) {
  const src = readFileSync(traced, "utf8");
  const needle = "symlinkSync(symlink, to);";
  if (src.includes(needle) && !src.includes("absTarget")) {
    const replacement = [
      'if (process.platform === "win32") {',
      "    const absTarget = path.resolve(path.dirname(from), symlink);",
      '    symlinkSync(absTarget, to, "junction");',
      "} else {",
      "    symlinkSync(symlink, to);",
      "}",
    ].join("\n                ");
    writeFileSync(traced, src.replace(needle, replacement));
    patched++;
    console.log("[patch-opennext] copyTracedFiles: junction fallback applied.");
  }
}

// 2) sharp external in the Cloudflare server bundle.
const bundler = findFile("@opennextjs+cloudflare@", [
  "@opennextjs",
  "cloudflare",
  "dist",
  "cli",
  "build",
  "open-next",
  "createServerBundle.js",
]);
if (bundler) {
  const src = readFileSync(bundler, "utf8");
  const needle = 'external: ["./middleware.mjs"],';
  if (src.includes(needle) && !src.includes('"sharp"')) {
    writeFileSync(bundler, src.replace(needle, 'external: ["./middleware.mjs", "sharp"],'));
    patched++;
    console.log("[patch-opennext] createServerBundle: sharp externalized.");
  }
}

console.log(`[patch-opennext] done (${patched} patch(es) applied).`);
