/**
 * Enters the formulas missing from the five remaining prose-only formula cards in
 * CPA content (audit of all 302 topics found exactly these):
 *
 *   - Recognition vs. Measurement: "Formulas / Single sum:" card + empty "Annuity"
 *     heading — formulas copied verbatim from the topic's present-value table.
 *   - PPE general depreciation slot: straight-line formula copied verbatim from the
 *     topic's depreciation quick-reference table.
 *   - PPE depletion slot: depletion-rate formula copied verbatim from the topic's
 *     Depletion Rate card.
 *   - Pensions amortization slot + Capital Structure WACC slot: no candidate cell
 *     exists in either topic, so the standard formula matching the following
 *     sentence is entered ("Amortization of Prior Service Cost = … ÷ Average
 *     Remaining Service Life"; "WACC = (Weight of Equity × Cost of Equity) +
 *     (Weight of Debt × Cost of Debt × (1 − Tax Rate))").
 *
 * Idempotent: every rule is guarded by the current text not already containing the
 * formula. EPS diluted-EPS and stock-modification cards already contain their
 * formulas in long text and are left untouched.
 *
 *   pnpm exec tsx scripts/fill-formula-cards.mts            # dry run
 *   pnpm exec tsx scripts/fill-formula-cards.mts --apply    # back up + write
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { collectFormulaCandidates } from "../lib/formula-fill.ts";

type Any = Record<string, any>;

const WACC_FORMULA =
  "WACC = (Weight of Equity × Cost of Equity) + (Weight of Debt × Cost of Debt × (1 − Tax Rate))";
const AMORTIZATION_FORMULA =
  "Amortization of Prior Service Cost = Unrecognized Prior Service Cost ÷ Average Remaining Service Life";

function findCell(candidates: ReturnType<typeof collectFormulaCandidates>, labelIncludes: string): string | null {
  const hit = candidates.find((c) => c.label.toLowerCase().includes(labelIncludes));
  return hit?.text ?? null;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const APPLY = process.argv.includes("--apply");

  const topics = await prisma.topic.findMany({
    where: { chapter: { book: { certification: { slug: "cpa" } } } },
    select: { id: true, title: true, richContent: true },
  });

  const updates: Array<{ id: string; title: string; richContent: unknown }> = [];
  const changes: string[] = [];

  for (const topic of topics) {
    const rich = structuredClone(topic.richContent) as Any;
    const sections: Any[] = rich?.conceptSections ?? [];
    if (!sections.length) continue;
    const candidates = collectFormulaCandidates({
      conceptSections: sections,
      framework: rich?.framework,
      finalSummary: rich?.finalSummary,
    });

    for (const section of sections) {
      const parts: Any[] = section.parts ?? [];
      parts.forEach((part: Any, pi: number) => {
        const title = String(part.title ?? "").trim();
        const text = String(part.text ?? "").trim();

        // Recognition: "Formulas / Single sum:" + following empty "Annuity" heading.
        if (part.kind === "formula" && title === "Formulas" && text === "Single sum:") {
          const cell = findCell(candidates, "single sum");
          if (cell) {
            part.text = `Single sum:\n\n${cell}`;
            changes.push(`${topic.title} [${part.id}] Formulas += ${cell}`);
            const next = parts[pi + 1];
            if (next && String(next.title ?? "").trim() === "Annuity" && !String(next.text ?? "").trim()) {
              const annuityCell = findCell(candidates, "annuity");
              if (annuityCell) {
                next.kind = "formula";
                next.text = annuityCell;
                changes.push(`${topic.title} [${next.id}] Annuity -> ${annuityCell}`);
              }
            }
          }
          return;
        }

        // PPE: general depreciation formula slot (prose-only formula card).
        if (part.kind === "formula" && title === "Formula" && text.startsWith("Depreciation begins when")) {
          const cell = findCell(candidates, "straight-line");
          if (cell && !text.startsWith(cell)) {
            part.text = `${cell}\n\n${text}`;
            changes.push(`${topic.title} [${part.id}] general depreciation += ${cell}`);
          }
          return;
        }

        // PPE: depletion formula slot (trap prose only).
        if (part.kind === "formula" && title.startsWith("Formula: Depletion Goes to Inventory First")) {
          const cell = findCell(candidates, "depletion rate");
          if (cell && !text.startsWith(cell)) {
            part.text = `${cell}\n\n${text}`;
            changes.push(`${topic.title} [${part.id}] depletion += ${cell}`);
          }
          return;
        }

        // Pensions: prior-service-cost amortization slot.
        if (part.kind === "formula" && title === "Formula" && text.startsWith("If the workforce is mostly inactive")) {
          if (!text.startsWith(AMORTIZATION_FORMULA)) {
            part.text = `${AMORTIZATION_FORMULA}\n\n${text}`;
            changes.push(`${topic.title} [${part.id}] amortization += ${AMORTIZATION_FORMULA}`);
          }
          return;
        }

        // Capital Structure: WACC slot ("(Where and are the target weights…)").
        if (part.kind === "formula" && text.startsWith("(Where and are the target market-value weights")) {
          if (!text.startsWith(WACC_FORMULA)) {
            part.text = `${WACC_FORMULA}\n\n${text}`;
            changes.push(`${topic.title} [${part.id}] WACC += ${WACC_FORMULA}`);
          }
        }
      });
    }

    if (changes.some((c) => c.startsWith(topic.title))) {
      updates.push({ id: topic.id, title: topic.title, richContent: rich });
    }
  }

  console.log(`mode=${APPLY ? "apply" : "dry-run"} changedTopics=${updates.length}`);
  for (const c of changes) console.log(" +", c);

  if (!APPLY) {
    console.log("\ndry run — nothing written");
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
  const backupFile = path.join(outDir, `formula-cards-${stamp}.json`);
  const backupRows = topics.filter((t) => updates.some((u) => u.id === t.id));
  fs.writeFileSync(backupFile, JSON.stringify(backupRows, null, 2));
  console.log(`\nbackup → ${backupFile}`);

  for (const update of updates) {
    await prisma.topic.update({ where: { id: update.id }, data: { richContent: update.richContent as never } });
    console.log(`updated ${update.title}`);
  }
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
