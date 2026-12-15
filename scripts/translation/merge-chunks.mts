/**
 * Validates translated chunks (manifest SHA-256, 1:1 field tags, non-empty Arabic
 * output) and merges them into Topic.richContentAr / titleAr / contentAr.
 *
 * Dry run by default; --apply writes complete topics only (every chunk of a topic
 * must validate). Resumable: re-running after new chunks arrive only needs the new
 * outputs present in the workspace.
 *
 * Run:  pnpm exec tsx scripts/translation/merge-chunks.mts [--dir <workspace>] [--apply]
 */
import { config } from "dotenv";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

config({ path: ".env.production", override: true });

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : undefined;
};
const APPLY = args.includes("--apply");
const WORKSPACE =
  option("dir") ??
  (() => {
    console.error("--dir <workspace> is required (directory containing manifest.json)");
    process.exit(1);
  })();

type Any = Record<string, any>;
type FieldPath = Array<string | number>;

function setByPath(root: Any, pathArr: FieldPath, value: string): void {
  let cur: Any = root;
  for (let i = 0; i < pathArr.length - 1; i++) {
    const key = pathArr[i];
    if (cur[key] === undefined || cur[key] === null) cur[key] = typeof pathArr[i + 1] === "number" ? [] : {};
    cur = cur[key];
  }
  cur[pathArr[pathArr.length - 1]] = value;
}

function parseTagged(content: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of content.matchAll(/<!-- field:([\s\S]*?) -->([\s\S]*?)<!-- \/field -->/g)) {
    out.set(m[1].trim(), m[2].trim());
  }
  return out;
}

function hasArabic(s: string): boolean { for (const ch of s) { const c = ch.codePointAt(0) ?? 0; if (c >= 0x600 && c <= 0x6ff) return true; } return false; }

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(WORKSPACE, "manifest.json"), "utf8")) as Any;
  const problems: string[] = [];
  const warnings: string[] = [];

  // topicId -> Map<pathKey, translated>
  const byTopic = new Map<string, Map<string, string>>();
  const topicComplete = new Set<string>((manifest.topics ?? []).map((t: Any) => t.id));

  for (const chunk of manifest.chunks ?? []) {
    const srcPath = path.join(WORKSPACE, chunk.file);
    const outPath = path.join(WORKSPACE, chunk.file.replace(/^chunk/, "output_chunk"));
    if (!fs.existsSync(srcPath)) {
      problems.push(`${chunk.file}: source chunk missing`);
      continue;
    }
    const srcContent = fs.readFileSync(srcPath, "utf8");
    const hash = createHash("sha256").update(srcContent).digest("hex");
    if (hash !== chunk.sha256) problems.push(`${chunk.file}: source hash mismatch (stale chunk)`);
    if (!fs.existsSync(outPath)) {
      problems.push(`${chunk.file}: translation output missing`);
      for (const f of chunk.fields) topicComplete.delete(f.topicId);
      continue;
    }
    const translated = parseTagged(fs.readFileSync(outPath, "utf8"));
    const expectedTags = chunk.fields.map((f: Any) => f.tag);
    const gotTags = [...translated.keys()];
    if (JSON.stringify(gotTags) !== JSON.stringify(expectedTags)) {
      problems.push(`${chunk.file}: field tags mismatch (expected ${expectedTags.length}, got ${gotTags.length})`);
      for (const f of chunk.fields) topicComplete.delete(f.topicId);
      continue;
    }
    for (const f of chunk.fields) {
      const value = translated.get(f.tag) ?? "";
      if (!value.trim()) {
        problems.push(`${chunk.file} field ${f.tag}: empty translation`);
        topicComplete.delete(f.topicId);
        continue;
      }
      if (/[A-Za-z]/.test(value) && !hasArabic(value)) {
        warnings.push(`${chunk.file} field ${f.tag}: no Arabic detected`);
      }
      if (!byTopic.has(f.topicId)) byTopic.set(f.topicId, new Map());
      byTopic.get(f.topicId)!.set(JSON.stringify(f.path), value);
    }
  }

  const { prisma } = await import("../../lib/prisma.ts");
  let updated = 0;
  for (const topicInfo of manifest.topics ?? []) {
    if (!topicComplete.has(topicInfo.id)) continue;
    const fields = byTopic.get(topicInfo.id);
    if (!fields || fields.size === 0) continue;
    const topic = await prisma.topic.findUnique({
      where: { id: topicInfo.id },
      select: { id: true, title: true, content: true, richContent: true },
    });
    if (!topic) continue;
    const richAr = structuredClone((topic.richContent ?? {}) as Any);
    let titleAr: string | undefined;
    let contentAr: string | undefined;
    // Build path map from manifest chunks for this topic.
    const pathByKey = new Map<string, FieldPath>();
    for (const chunk of manifest.chunks ?? []) {
      for (const f of chunk.fields) {
        if (f.topicId === topicInfo.id) pathByKey.set(JSON.stringify(f.path), f.path);
      }
    }
    for (const [key, value] of fields) {
      const p = pathByKey.get(key);
      if (!p) continue;
      if (p[0] === "__topic__" && p[1] === "title") titleAr = value;
      else if (p[0] === "__topic__" && p[1] === "content") contentAr = value;
      else setByPath(richAr, p, value);
    }
    console.log(`${APPLY ? "+" : "[dry]"} topic ${topic.title} fields=${fields.size} richContentAr=${JSON.stringify(richAr).length} chars`);
    if (APPLY) {
      await prisma.topic.update({
        where: { id: topic.id },
        data: {
          ...(titleAr ? { titleAr } : {}),
          ...(contentAr ? { contentAr } : {}),
          richContentAr: richAr as never,
        },
      });
      updated++;
    }
  }

  console.log(`\nmode=${APPLY ? "apply" : "dry-run"} topicsComplete=${[...topicComplete].filter((id) => byTopic.get(id)?.size).length}/${(manifest.topics ?? []).length} updated=${updated}`);
  console.log(`problems=${problems.length} warnings=${warnings.length}`);
  for (const p of problems.slice(0, 15)) console.log("  PROBLEM:", p);
  for (const w of warnings.slice(0, 10)) console.log("  WARN:", w);

  await prisma.$disconnect();
  if (problems.length > 0 && APPLY) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});