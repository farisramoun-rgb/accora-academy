/**
 * Pushes secrets from .env.local to the deployed Worker (wrangler secret bulk).
 * Overrides NEXTAUTH_URL to the production domain. Values are never printed;
 * the temp JSON is written under .wrangler/ (gitignored) and deleted afterwards.
 *
 *   node scripts/deploy-secrets.mjs
 *
 * Requires `wrangler login` first.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const envPath = join(process.cwd(), ".env.local");
if (!existsSync(envPath)) {
  console.error(".env.local not found — nothing to upload.");
  process.exit(1);
}

const secrets = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line.trim());
  if (match && match[2] !== "") secrets[match[1]] = match[2];
}
// Production origin (local dev value must not leak into the deployed Worker).
secrets.NEXTAUTH_URL = "https://accoraacademy.com";

const outDir = join(process.cwd(), ".wrangler");
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "secrets-deploy.json");
writeFileSync(outFile, JSON.stringify(secrets));

const wranglerJs = join(process.cwd(), "node_modules", "wrangler", "bin", "wrangler.js");
try {
  console.log(`Uploading ${Object.keys(secrets).length} secrets ...`);
  execFileSync(process.execPath, [wranglerJs, "secret", "bulk", outFile], { stdio: "inherit" });
  console.log("Secrets uploaded.");
} finally {
  unlinkSync(outFile);
}
