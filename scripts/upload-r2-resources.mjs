/**
 * Uploads private-resources/** to the R2 bucket used in production
 * (wrangler.toml: binding RESOURCES -> bucket accora-resources).
 *
 *   node scripts/upload-r2-resources.mjs           # remote bucket (REST API)
 *   node scripts/upload-r2-resources.mjs --local   # local wrangler dev bucket
 *
 * Remote mode talks to the Cloudflare REST API directly (fetch) — wrangler's
 * `r2 object put` boots the local workerd runtime, which crashes on this
 * Windows machine. Requires CLOUDFLARE_API_TOKEN in the environment.
 * Objects keep their relative path (cma-part-1/<slug>.docx) — the same key
 * the /api/resources route looks up.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const bucket = process.env.R2_BUCKET || "accora-resources";
const local = process.argv.includes("--local");
const root = join(process.cwd(), "private-resources");
const onlyFlag = process.argv.indexOf("--only");
const only = onlyFlag >= 0 ? process.argv[onlyFlag + 1] : null;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out.sort();
}

const files = walk(root).filter((file) => !only || relative(root, file).split("\\").join("/").startsWith(only));

if (local) {
  const wranglerJs = join(process.cwd(), "node_modules", "wrangler", "bin", "wrangler.js");
  console.log(`Uploading ${files.length} files to local r2://${bucket} ...`);
  let done = 0;
  for (const file of files) {
    const key = relative(root, file).split("\\").join("/");
    execFileSync(process.execPath, [wranglerJs, "r2", "object", "put", `${bucket}/${key}`, `--file=${file}`, "--local"], {
      stdio: "pipe",
    });
    done++;
    if (done % 20 === 0 || done === files.length) console.log(`  ${done}/${files.length}`);
  }
  console.log(`Done: ${done} objects uploaded (local).`);
} else {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) {
    console.error("CLOUDFLARE_API_TOKEN is not set. Run from a shell with the token env var exported.");
    process.exit(1);
  }
  const api = "https://api.cloudflare.com/client/v4";
  const headers = { Authorization: `Bearer ${token}` };

  const accountsRes = await fetch(`${api}/accounts`, { headers });
  const accountsJson = await accountsRes.json();
  if (!accountsJson.success) {
    console.error("Failed to list accounts:", JSON.stringify(accountsJson.errors));
    process.exit(1);
  }
  const accountId = accountsJson.result[0].id;

  console.log(`Uploading ${files.length} files to r2://${bucket} via API ...`);
  let done = 0;
  for (const file of files) {
    const key = relative(root, file).split("\\").join("/");
    const url = `${api}/accounts/${accountId}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "PUT",
      headers,
      body: readFileSync(file),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error(`Failed to upload ${key}: HTTP ${res.status} ${text.slice(0, 300)}`);
      process.exit(1);
    }
    done++;
    if (done % 20 === 0 || done === files.length) console.log(`  ${done}/${files.length}`);
  }
  console.log(`Done: ${done} objects uploaded.`);
}
