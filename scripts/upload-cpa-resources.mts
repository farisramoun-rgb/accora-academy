/**
 * Copies formatted CPA (2026) documents into private-resources/<part>/<slug>.docx
 * and registers them as topic REFERENCE_CARD attachments (mirrors the CMA flow in
 * scripts/upload-part-resources.mts). Idempotent: overwrites files, dedupes rows.
 *
 *   pnpm exec tsx scripts/upload-cpa-resources.mts --dry-run
 *   pnpm exec tsx scripts/upload-cpa-resources.mts
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";

const DRY = process.argv.includes("--dry-run");
const PARTS = ["FAR", "AUD", "REG", "TCP", "ISC", "BAR"];
const CPA_CONTENT = "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content";

function titleNumOf(file: string): [number, number] | null {
  const m = /^(\d+)\.(\d+)\.docx$/i.exec(file);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");

  let copied = 0, created = 0, existed = 0;
  const problems: string[] = [];

  for (const part of PARTS) {
    const dir = path.join(CPA_CONTENT, `${part} 2026`);
    const label = `cpa-${part.toLowerCase()}`;
    const privDir = path.join("private-resources", label);
    if (!DRY) fs.mkdirSync(privDir, { recursive: true });

    const files = fs.readdirSync(dir).filter((f) => /^\d+\.\d+\.docx$/i.test(f)).sort();
    for (const file of files) {
      const [chNum, tpNum] = titleNumOf(file)!;
      const topic = await prisma.topic.findFirst({
        where: {
          chapter: { book: { title: part, certification: { slug: "cpa" } }, order: chNum },
          order: tpNum,
        },
        select: { id: true, title: true, slug: true },
      });
      if (!topic) { problems.push(`${part}/${file}: no DB topic`); continue; }
      const destRel = `${label}/${topic.slug}.docx`;
      const destAbs = path.join("private-resources", destRel);
      if (!DRY) fs.copyFileSync(path.join(dir, file), destAbs);
      copied++;

      const existing = await prisma.attachment.findFirst({ where: { url: destRel, topicId: topic.id }, select: { id: true } });
      if (existing) { existed++; continue; }
      if (!DRY) {
        await prisma.attachment.create({
          data: { kind: "REFERENCE_CARD", label: `${topic.title} — Notes`, url: destRel, order: 0, topicId: topic.id },
        });
        created++;
      }
    }
    console.log(`${part}: processed ${files.length}`);
  }

  console.log(`copied=${copied} created=${created} existed=${existed} problems=${problems.length}${DRY ? " [dry-run]" : ""}`);
  for (const p of problems.slice(0, 20)) console.log(`  ${p}`);
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
