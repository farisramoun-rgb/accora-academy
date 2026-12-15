/**
 * Backfills CPA topic meta (learning time + difficulty) so the study page can render
 * Duration/Difficulty cards like CMA topics. Sources, in order:
 *
 *   1. the topic's stored content text ("Duration: 18 minutes Difficulty: [Hard]"),
 *   2. the original docx learning-objective header line in private-resources/cpa-*,
 *      matched to the topic by its Title paragraph.
 *
 * Existing values are never overwritten (conflicts are reported). Dry run by default.
 *
 *   pnpm exec tsx scripts/backfill-cpa-meta.mts            # dry run
 *   pnpm exec tsx scripts/backfill-cpa-meta.mts --apply    # back up + write
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { parseTopicMeta } from "../lib/topic-meta.ts";

type Any = Record<string, any>;

function normalizeTitle(title: string): string {
  return title
    .replace(/^\s*\d+(?:\.\d+)?\s+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function docxMetaByTitle(): Promise<Map<string, { duration?: number; difficulty?: string }>> {
  const map = new Map<string, { duration?: number; difficulty?: string }>();
  const dirs = ["cpa-far", "cpa-aud", "cpa-reg", "cpa-bar", "cpa-isc", "cpa-tcp"];
  for (const dir of dirs) {
    const dirPath = path.join("private-resources", dir);
    if (!fs.existsSync(dirPath)) continue;
    for (const file of fs.readdirSync(dirPath).filter((f) => f.toLowerCase().endsWith(".docx"))) {
      const zip = await JSZip.loadAsync(fs.readFileSync(path.join(dirPath, file))).catch(() => null);
      if (!zip) continue;
      const stylesXml = (await zip.file("word/styles.xml")?.async("string")) ?? "";
      const styles = new Map<string, string>();
      for (const m of stylesXml.matchAll(/<w:style [^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
        styles.set(m[1], (m[2].match(/<w:name w:val="([^"]+)"/) || [])[1] ?? m[1]);
      }
      const doc = (await zip.file("word/document.xml")?.async("string")) ?? "";
      const body = (doc.match(/<w:body>([\s\S]*)<\/w:body>/) || [])[1] ?? doc;
      const paras = body.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
      let title: string | undefined;
      const texts: string[] = [];
      for (const p of paras) {
        const text = [...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("").replace(/\s+/g, " ").trim();
        if (!text) continue;
        texts.push(text);
        const styleId = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] ?? "";
        if (!title && styles.get(styleId) === "Title") title = text;
      }
      if (!title) continue;
      const parsed = parseTopicMeta(texts.join("\n"));
      const key = normalizeTitle(title);
      if (!map.has(key)) {
        map.set(key, { duration: parsed.learningTimeMinutes, difficulty: parsed.difficulty });
      }
    }
  }
  return map;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const APPLY = process.argv.includes("--apply");

  const topics = await prisma.topic.findMany({
    where: { chapter: { book: { certification: { slug: "cpa" } } } },
    select: { id: true, title: true, content: true, richContent: true },
  });

  const docxMap = await docxMetaByTitle();
  console.log(`docx titles mapped: ${docxMap.size}`);

  const updates: Array<{ id: string; title: string; richContent: unknown }> = [];
  let durationFromContent = 0, durationFromDocx = 0, conflicts = 0;
  const stillMissingDuration: string[] = [];
  const stillMissingDifficulty: string[] = [];
  const conflictSamples: string[] = [];

  for (const topic of topics) {
    const rich = { ...((topic.richContent ?? {}) as Any) };
    let changed = false;

    const fromText = parseTopicMeta(String(topic.content ?? ""));
    const fromDocx = docxMap.get(normalizeTitle(topic.title));

    if (!rich.learningTimeMinutes) {
      const duration = fromText.learningTimeMinutes ?? fromDocx?.duration;
      if (duration) {
        rich.learningTimeMinutes = duration;
        changed = true;
        if (fromText.learningTimeMinutes) durationFromContent++;
        else durationFromDocx++;
      }
    } else {
      const parsed = fromText.learningTimeMinutes ?? fromDocx?.duration;
      if (parsed && parsed !== rich.learningTimeMinutes) {
        conflicts++;
        if (conflictSamples.length < 8) conflictSamples.push(`${topic.title}: stored=${rich.learningTimeMinutes} parsed=${parsed}`);
      }
    }

    if (!rich.difficulty) {
      const difficulty = fromText.difficulty ?? fromDocx?.difficulty;
      if (difficulty) {
        rich.difficulty = difficulty;
        changed = true;
      }
    }

    if (!rich.learningTimeMinutes) stillMissingDuration.push(topic.title);
    if (!rich.difficulty) stillMissingDifficulty.push(topic.title);
    if (changed) updates.push({ id: topic.id, title: topic.title, richContent: rich });
  }

  console.log(`mode=${APPLY ? "apply" : "dry-run"} topics=${topics.length} changed=${updates.length} (duration from content=${durationFromContent}, from docx=${durationFromDocx}) conflicts=${conflicts}`);
  for (const s of conflictSamples) console.log("  CONFLICT", s);
  console.log(`still missing duration: ${stillMissingDuration.length}${stillMissingDuration.length ? " :: " + stillMissingDuration.slice(0, 10).join(" | ") : ""}`);
  console.log(`still missing difficulty: ${stillMissingDifficulty.length}${stillMissingDifficulty.length ? " :: " + stillMissingDifficulty.slice(0, 10).join(" | ") : ""}`);

  if (!APPLY) {
    await prisma.$disconnect();
    return;
  }
  if (updates.length === 0) {
    console.log("nothing to update");
    await prisma.$disconnect();
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.env.TEMP ?? ".", "cpa-rich-backup");
  fs.mkdirSync(outDir, { recursive: true });
  const backupFile = path.join(outDir, `cpa-meta-${stamp}.json`);
  const backupRows = topics.filter((t) => updates.some((u) => u.id === t.id));
  fs.writeFileSync(backupFile, JSON.stringify(backupRows, null, 2));
  console.log(`\nbackup → ${backupFile}`);

  for (const update of updates) {
    await prisma.topic.update({ where: { id: update.id }, data: { richContent: update.richContent as never } });
  }
  console.log(`updated ${updates.length} topics`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
