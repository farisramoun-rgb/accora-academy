import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const TOC_FILES: Record<string, string> = {
  FAR: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\FAR 2026\\Table content.docx",
  AUD: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\AUD 2026\\AUD Content.docx",
  REG: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\REG 2026\\REG Content.docx",
  TCP: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\TCP 2026\\Content.docx",
  ISC: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\ISC 2026\\Content.docx",
  BAR: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content\\BAR 2026\\BAR Content.docx",
};

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
   .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

async function docxText(file: string): Promise<string> {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const xml = await zip.file("word/document.xml")!.async("string");
  return [...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decode(m[1])).join(" ");
}

function parseChapterTitles(text: string): Map<number, string> {
  const map = new Map<number, string>();
  for (const m of text.matchAll(/Chapter\s+(\d+)\s*:\s*([^0-9]{3,90}?)(?=\s+(?:\d+\.\d+\s|Chapter\s+\d+\s*:|SECTION\s+\d+\s*:|$))/gi)) {
    const num = Number(m[1]);
    const title = m[2]
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\s+(Total|topics?|hours?|Approx\.?\s*Time).*$/i, "")
      .replace(/\s*\[(Regenerate[^\]]*)\]\s*$/i, "")
      .trim();
    if (title && !map.has(num)) map.set(num, title);
  }
  return map;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");
  const apply = process.argv.includes("--apply");
  for (const [part, file] of Object.entries(TOC_FILES)) {
    const text = await docxText(file);
    const titles = parseChapterTitles(text);
    console.log(`\n== ${part}: ${titles.size} chapter titles`);
    for (const [num, title] of [...titles.entries()].sort((a, b) => a[0] - b[0])) {
      console.log(`  ${num}: ${title}`);
      if (apply) {
        const book = await prisma.book.findFirst({ where: { title: part, certification: { slug: "cpa" } }, select: { id: true } });
        if (book) {
          await prisma.chapter.updateMany({ where: { bookId: book.id, order: num }, data: { title } });
        }
      }
    }
  }
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
