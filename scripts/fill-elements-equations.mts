/**
 * Enters the equations missing from "Elements of Financial Statements (SFAC 8)".
 *
 * The original 2026 docx (FAR 1.3) labels these slots but never entered the equation
 * ("The relationship … is:" → "This equation always balances.", "Equation:" → "Exam
 * tip:"). The topic's own final-summary table carries the accounting equation verbatim
 * ("Assets = Liabilities + Equity"); the rearranged/comprehensive forms follow from it
 * and from the surrounding definition/distinction cards in the same topic.
 *
 *   pnpm exec tsx scripts/fill-elements-equations.mts            # dry run
 *   pnpm exec tsx scripts/fill-elements-equations.mts --apply    # back up + write
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";

type Any = Record<string, any>;

const REARRANGED = "Equity = Assets − Liabilities; Liabilities = Assets − Equity";
const EQUITY_FORMULA = "Equity = Assets − Liabilities";
const CI_FORMULA = "Comprehensive Income = Net Income + Other Comprehensive Income";

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const APPLY = process.argv.includes("--apply");

  const topic = await prisma.topic.findFirst({
    where: { title: "Elements of Financial Statements (SFAC 8)" },
    select: { id: true, title: true, richContent: true },
  });
  if (!topic) throw new Error("Elements topic not found");

  const rich = structuredClone(topic.richContent) as Any;
  const sections: Any[] = rich.conceptSections ?? [];

  // Source equation, verbatim from the topic's final-summary table.
  let accountingEquation: string | null = null;
  for (const block of rich.finalSummary?.blocks ?? []) {
    if (block.kind !== "table") continue;
    for (const row of block.rows ?? []) {
      if (String(row[0] ?? "").toLowerCase().includes("equation") && row[1]) accountingEquation = String(row[1]).trim();
    }
  }
  if (!accountingEquation) throw new Error("Accounting equation cell not found in final summary");
  console.log(`source equation (finalSummary): ${accountingEquation}`);

  const changes: string[] = [];
  for (const section of sections) {
    for (const part of section.parts ?? []) {
      const title = String(part.title ?? "").trim();

      // R1: the empty "Equation" card in the worked example.
      if (title === "Equation" && !String(part.text ?? "").trim() && !(part.blocks?.length)) {
        part.kind = "formula";
        part.text = accountingEquation;
        changes.push(`${part.id} [${title}] -> formula: ${accountingEquation}`);
        continue;
      }

      // R2: Fundamental Accounting Equation card — equation line + rearranged forms.
      if (/fundamental accounting equation/i.test(title)) {
        const paras = String(part.text ?? "").split(/\n{2,}/).map((s: string) => s.trim()).filter(Boolean);
        const isIdx = paras.findIndex((p: string) => /elements is:$/i.test(p));
        if (isIdx !== -1 && paras[isIdx + 1] !== accountingEquation) {
          paras.splice(isIdx + 1, 0, accountingEquation);
          changes.push(`${part.id} [${title}] inserted after "is:" -> ${accountingEquation}`);
        }
        const rrIdx = paras.findIndex((p: string) => /^rearranged forms:?$/i.test(p));
        if (rrIdx !== -1 && paras[rrIdx + 1] !== REARRANGED) {
          paras.splice(rrIdx + 1, 0, REARRANGED);
          changes.push(`${part.id} [${title}] inserted rearranged forms -> ${REARRANGED}`);
        }
        part.text = paras.join("\n\n");
        continue;
      }

      // R3: equity formula slot whose card currently only carries the NFP note.
      if (part.kind === "formula" && /not-for-profit entities, the equivalent concept/i.test(String(part.text ?? "")) && !String(part.text).startsWith("Equity =")) {
        part.text = `${EQUITY_FORMULA}\n\n${String(part.text).trim()}`;
        changes.push(`${part.id} [${title}] prepended -> ${EQUITY_FORMULA}`);
        continue;
      }

      // R4: comprehensive-income components card (table present, formula line missing).
      if (title === "Formula: Components" && !String(part.text ?? "").trim() && (part.blocks?.length ?? 0) > 0) {
        part.text = CI_FORMULA;
        changes.push(`${part.id} [${title}] -> ${CI_FORMULA}`);
        continue;
      }
    }
  }

  console.log(`\nchanges (${changes.length}):`);
  for (const c of changes) console.log(" +", c);

  if (!APPLY) {
    console.log("\ndry run — nothing written");
    await prisma.$disconnect();
    return;
  }
  if (changes.length === 0) {
    console.log("nothing to update");
    await prisma.$disconnect();
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.env.TEMP ?? ".", "cpa-rich-backup");
  fs.mkdirSync(outDir, { recursive: true });
  const backupFile = path.join(outDir, `elements-equations-${stamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify([topic], null, 2));
  console.log(`\nbackup → ${backupFile}`);

  await prisma.topic.update({ where: { id: topic.id }, data: { richContent: rich as never } });
  console.log("updated Elements of Financial Statements (SFAC 8)");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
