/**
 * Exports every CPA topic's richContent to a timestamped JSON file before a re-import.
 *   pnpm exec tsx scripts/backup-cpa-rich.mts
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";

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
      slug: true,
      order: true,
      chapter: { select: { id: true, order: true, title: true, book: { select: { title: true } } } },
      richContent: true,
      content: true,
    },
    orderBy: [{ chapter: { book: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }],
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.env.TEMP ?? ".", "cpa-rich-backup");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(topics, null, 2));
  console.log(`backed up ${topics.length} CPA topics → ${file}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
