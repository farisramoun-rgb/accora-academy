/**
 * Re-shapes CPA concept prose into the typed part model (definition / plain language /
 * example / exam insight / tip / trap / rule / formula / concept / bullets).
 *
 * The CPA documents are flowing prose with inline labels; the importer stored that as
 * one flat `body` part per run, so topics rendered as a wall of text. This backfill only
 * re-groups the existing text — no wording is added, removed, or rewritten — and keeps
 * tables and simulators exactly where they were.
 *
 *   pnpm exec tsx scripts/enrich-cpa-concepts.mts                  # dry run
 *   pnpm exec tsx scripts/enrich-cpa-concepts.mts --apply          # back up + write
 *   pnpm exec tsx scripts/enrich-cpa-concepts.mts --topic "Bonds"  # one topic
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { enrichConceptSections } from "../lib/concept-parts.ts";

const APPLY = process.argv.includes("--apply");
const TOPIC_FILTER = (() => {
  const i = process.argv.indexOf("--topic");
  return i !== -1 ? (process.argv[i + 1] ?? "").toLowerCase() : null;
})();

function kindCounts(sections: Array<{ parts?: Array<{ kind?: string }> }> | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const section of sections ?? []) {
    for (const part of section.parts ?? []) {
      const kind = part.kind ?? "body";
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  return counts;
}

function formatCounts(counts: Map<string, number>): string {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([kind, count]) => `${kind}=${count}`)
    .join(", ");
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");

  const cert = await prisma.certification.findFirst({ where: { slug: "cpa" }, select: { id: true } });
  if (!cert) throw new Error("CPA certification not found");

  const topics = await prisma.topic.findMany({
    where: { chapter: { certificationId: cert.id } },
    select: {
      id: true,
      title: true,
      richContent: true,
      chapter: { select: { book: { select: { title: true } } } },
    },
    orderBy: [{ chapter: { book: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }],
  });

  const selected = TOPIC_FILTER
    ? topics.filter((topic) => topic.title.toLowerCase().includes(TOPIC_FILTER))
    : topics;

  const before = new Map<string, number>();
  const after = new Map<string, number>();
  let changed = 0;
  let withSections = 0;
  const updates: Array<{ id: string; richContent: unknown }> = [];

  for (const topic of selected) {
    const rich = (topic.richContent ?? null) as Record<string, unknown> | null;
    const sections = Array.isArray(rich?.conceptSections)
      ? (rich!.conceptSections as Array<{ parts?: Array<{ kind?: string }> }>)
      : undefined;
    if (!sections || sections.length === 0) continue;
    withSections++;

    for (const [kind, count] of kindCounts(sections)) before.set(kind, (before.get(kind) ?? 0) + count);

    const enriched = enrichConceptSections(sections as never);
    for (const [kind, count] of kindCounts(enriched)) after.set(kind, (after.get(kind) ?? 0) + count);

    const next = { ...rich, conceptSections: enriched };
    if (JSON.stringify(next) === JSON.stringify(rich)) continue;
    changed++;
    updates.push({ id: topic.id, richContent: next });
  }

  console.log(`mode=${APPLY ? "apply" : "dry-run"} topics=${selected.length} withSections=${withSections} changed=${changed}`);
  console.log(`before: ${formatCounts(before)}`);
  console.log(`after:  ${formatCounts(after)}`);

  if (!APPLY) {
    // Show what one topic becomes so the dry run is verifiable at a glance.
    const sample = selected.find((topic) => {
      const rich = topic.richContent as Record<string, unknown> | null;
      return Array.isArray(rich?.conceptSections) && (rich!.conceptSections as unknown[]).length > 0;
    });
    if (sample) {
      const rich = sample.richContent as { conceptSections: Array<{ title?: string; parts?: Array<{ kind: string; title?: string; text?: string }> }> };
      const enriched = enrichConceptSections(rich.conceptSections as never) ?? [];
      console.log(`\nsample: ${sample.chapter.book.title} / ${sample.title}`);
      for (const section of enriched.slice(0, 2)) {
        console.log(`  concept: ${section.title ?? "(untitled)"}`);
        for (const part of section.parts ?? []) {
          const preview = (part.text ?? "").replace(/\s+/g, " ").slice(0, 70);
          console.log(`    - ${part.kind}${part.title ? ` (${part.title})` : ""}: ${preview}`);
        }
      }
    }
    await prisma.$disconnect();
    return;
  }

  if (updates.length === 0) {
    console.log("nothing to update");
    await prisma.$disconnect();
    return;
  }

  // Backup the rows we are about to touch (full richContent) before writing.
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.env.TEMP ?? ".", "cpa-rich-backup");
  fs.mkdirSync(outDir, { recursive: true });
  const backupFile = path.join(outDir, `enrich-${stamp}.json`);
  const backupRows = topics.filter((topic) => updates.some((update) => update.id === topic.id));
  fs.writeFileSync(backupFile, JSON.stringify(backupRows, null, 2));
  console.log(`backup → ${backupFile}`);

  let written = 0;
  for (const update of updates) {
    await prisma.topic.update({
      where: { id: update.id },
      data: { richContent: update.richContent as never },
    });
    written++;
    if (written % 25 === 0) console.log(`  ${written}/${updates.length}`);
  }
  console.log(`updated ${written} topics`);

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
