/**
 * Sanity-checks the imported CPA topic content.
 *   pnpm exec tsx scripts/verify-cpa-import.mts
 */
import { config } from "dotenv";

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");

  const cert = await prisma.certification.findFirst({ where: { slug: "cpa" }, select: { id: true } });
  if (!cert) throw new Error("CPA certification not found");

  const topics = await prisma.topic.findMany({
    where: { chapter: { certificationId: cert.id } },
    select: {
      title: true,
      richContent: true,
      chapter: { select: { order: true, book: { select: { title: true } } } },
    },
    orderBy: [{ chapter: { book: { order: "asc" } } }, { chapter: { order: "asc" } }],
  });

  let tableBlocks = 0;
  let tableRows = 0;
  let sims = 0;
  let partsWithBlocks = 0;
  const bad: string[] = [];
  const perBook = new Map<string, { topics: number; tables: number }>();

  for (const t of topics) {
    const rich: any = t.richContent ?? {};
    const label = `${t.chapter.book.title} ${t.chapter.order} "${t.title}"`;
    const raw = JSON.stringify(rich);
    if (raw.includes("[TABLE:")) bad.push(`${label}: [TABLE: placeholder`);
    if (raw.includes("[object Object]")) bad.push(`${label}: [object Object]`);
    if (raw.includes("• •")) bad.push(`${label}: double bullet`);
    let tables = 0;
    for (const cs of rich.conceptSections ?? []) {
      if (cs.simulator) sims++;
      for (const p of cs.parts ?? []) {
        if ((p.blocks ?? []).length) partsWithBlocks++;
        for (const b of p.blocks ?? []) {
          if (b.kind === "table") {
            tables++;
            tableBlocks++;
            tableRows += (b.rows ?? []).length + (b.columns?.length ? 1 : 0);
          }
        }
      }
    }
    const entry = perBook.get(t.chapter.book.title) ?? { topics: 0, tables: 0 };
    entry.topics++;
    entry.tables += tables;
    perBook.set(t.chapter.book.title, entry);
  }

  console.log(`topics=${topics.length} conceptTableBlocks=${tableBlocks} tableRows=${tableRows} partsWithBlocks=${partsWithBlocks} simulators=${sims}`);
  for (const [book, v] of [...perBook.entries()].sort()) console.log(`  ${book}: topics=${v.topics} tables=${v.tables}`);
  console.log(`problems=${bad.length}`);
  for (const b of bad.slice(0, 30)) console.log(`  ${b}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
