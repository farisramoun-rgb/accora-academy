/**
 * Runs `opennextjs-cloudflare build` with the `sharp` package temporarily
 * moved aside: sharp's native addon cannot bundle for Workers (and this app
 * never uses next/image, so the lazy require('sharp') in Next's image
 * optimizer is never exercised). Restores the directories afterwards.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync } from "node:fs";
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

process.exit(exitCode);
