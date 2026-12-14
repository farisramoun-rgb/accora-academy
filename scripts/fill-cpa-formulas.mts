/**
 * Enters missing CPA formulas copied from each topic's own tables (see
 * lib/formula-fill): retags "Formula:" cards whose body is a formula, copies
 * title-carried formulas into empty bodies, and inserts a formula card before
 * dangling "Formula:" parts only on a unique confident keyword match.
 *
 *   pnpm exec tsx scripts/fill-cpa-formulas.mts            # dry run (prints report)
 *   pnpm exec tsx scripts/fill-cpa-formulas.mts --apply    # back up + write
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { collectFormulaCandidates, fillMissingFormulas } from "../lib/formula-fill.ts";

type Any = Record<string, any>;

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const APPLY = process.argv.includes("--apply");

  const topics = await prisma.topic.findMany({
    where: { chapter: { book: { certification: { slug: "cpa" } } } },
    select: { id: true, title: true, richContent: true },
    orderBy: [{ chapter: { book: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }],
  });

  const updates: Array<{ id: string; title: string; richContent: unknown }> = [];
  const retagOnlyTopics: string[] = [];
  let totalInserted = 0;
  const allInserted: string[] = [];
  const allUnmatched: string[] = [];

  for (const topic of topics) {
    const rich = (topic.richContent ?? null) as Any | null;
    const sections = rich?.conceptSections;
    if (!Array.isArray(sections) || sections.length === 0) continue;

    const candidates = collectFormulaCandidates({
      conceptSections: sections,
      framework: rich?.framework,
      finalSummary: rich?.finalSummary,
    });
    const result = fillMissingFormulas(structuredClone(sections), candidates);
    for (const ins of result.inserted) {
      totalInserted++;
      allInserted.push(`${topic.title} :: part ${ins.partId} score=${ins.score} label=${JSON.stringify(ins.matchedLabel.slice(0, 90))} formula=${JSON.stringify(ins.formula.slice(0, 130))} ctx=${JSON.stringify(ins.context.slice(0, 110))}`);
    }
    for (const un of result.unmatched) {
      allUnmatched.push(`${topic.title} :: part ${un.partId} ctx=${JSON.stringify(un.context.slice(0, 130))}`);
    }

    const next = { ...rich, conceptSections: result.sections };
    if (JSON.stringify(next) === JSON.stringify(rich)) continue;
    updates.push({ id: topic.id, title: topic.title, richContent: next });
    if (result.inserted.length === 0) retagOnlyTopics.push(topic.title);
  }

  console.log(`mode=${APPLY ? "apply" : "dry-run"} topics=${topics.length} changedTopics=${updates.length} insertions=${totalInserted} unmatched=${allUnmatched.length}`);
  console.log("\ninsertions:");
  for (const line of allInserted) console.log(" +", line);
  console.log("\nretagged/title-copied only (no insertion):");
  for (const t of retagOnlyTopics) console.log(" ~", t);
  console.log("\nunmatched dangling Formula: points (left untouched):");
  for (const line of allUnmatched) console.log(" ?", line);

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
  const backupFile = path.join(outDir, `formula-fill-${stamp}.json`);
  const backupRows = topics.filter((topic) => updates.some((u) => u.id === topic.id));
  fs.writeFileSync(backupFile, JSON.stringify(backupRows, null, 2));
  console.log(`\nbackup → ${backupFile}`);

  let written = 0;
  for (const update of updates) {
    await prisma.topic.update({ where: { id: update.id }, data: { richContent: update.richContent as never } });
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
