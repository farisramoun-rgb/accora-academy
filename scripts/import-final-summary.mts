/**
 * Backfills template sections that were missing from imported CMA topics:
 * the Final Summary table (from the original Word documents) and, where absent,
 * TBS practice (from the extracted text). Only adds missing keys — simulators and
 * all existing richContent are preserved untouched.
 *
 * Sources: original (pre-formatting) .docx files backed up under
 * %TEMP%\cma-backup-all\<stamp>\cma-part-{1,2}-desktop\ and the extracted text in
 * scripts/part1-text|part2-text/Content.
 *
 *   pnpm exec tsx scripts/import-final-summary.mts            # dry-run report
 *   pnpm exec tsx scripts/import-final-summary.mts --apply    # write (backs up first)
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const APPLY = process.argv.includes("--apply");

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
   .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

function paraText(p: string): string {
  let t = "";
  for (const m of p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g)) {
    t += m[1] !== undefined ? decode(m[1]) : " ";
  }
  return t.replace(/\s+/g, " ").trim();
}

async function parseDocx(file: string): Promise<{ title: string; tables: string[][][] }> {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const xml = await zip.file("word/document.xml")!.async("string");
  const body = xml.slice(xml.indexOf("<w:body"));
  const firstP = body.match(/<w:p\b[\s\S]*?<\/w:p>/)?.[0] ?? "";
  const title = paraText(firstP).replace(/^\d+(\.\d+)*\s+/, "").trim();
  const tables: string[][][] = [];
  for (const tm of body.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g)) {
    const rows: string[][] = [];
    for (const rm of tm[0].matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)) {
      const cells: string[] = [];
      for (const cm of rm[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)) {
        const paras = [...cm[0].matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((x) => paraText(x[0]));
        cells.push(paras.filter(Boolean).join(" ").trim());
      }
      if (cells.some(Boolean)) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }
  return { title, tables };
}

function finalSummaryTable(tables: string[][][]): { columns: string[]; rows: string[][] } | null {
  let best: { columns: string[]; rows: string[][] } | null = null;
  for (const table of tables) {
    const header = table[0].map((c) => c.toLowerCase());
    const joined = header.join(" | ");
    if (joined.includes("concept") && (joined.includes("key point") || joined.includes("formula") || joined.includes("exam trap"))) {
      best = { columns: table[0], rows: table.slice(1) }; // last match wins (it is the closing table)
    }
  }
  if (!best || best.rows.length < 1 || best.columns.length < 2) return null;
  const cols = best.columns.length;
  best.rows = best.rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ""));
  return best;
}

function listFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(full, ext));
    else if (e.name.endsWith(ext)) out.push(full);
  }
  return out.sort();
}

function parseTbs(text: string): { prompt: string; modelAnswer: string } | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const qIdx = lines.findIndex((l) => /^Q\d+\s*\([^)]*Mini-Essay/i.test(l));
  if (qIdx === -1) return null;
  const prompt = lines[qIdx].replace(/^Q\d+\s*\([^)]*\):\s*/, "").trim();
  const aIdx = lines.findIndex((l, i) => i > qIdx && /Model Answer:/.test(l));
  if (aIdx === -1 || !prompt) return null;
  const first = lines[aIdx].replace(/^.*?Model Answer:\s*/, "").trim();
  const rest: string[] = [];
  for (let i = aIdx + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^[━─═\-]{3,}$/.test(l)) break;
    if (/Scenario-Based Application/.test(l)) break;
    if (l) rest.push(l);
  }
  const modelAnswer = [first, ...rest].filter(Boolean).join("\n\n");
  return prompt && modelAnswer ? { prompt, modelAnswer } : null;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");

  // Locate the newest backup of original desktop docx trees.
  const backupBase = path.join(process.env.TEMP ?? "", "cma-backup-all");
  const stamps = fs.existsSync(backupBase)
    ? fs.readdirSync(backupBase).map((n) => path.join(backupBase, n)).filter((p) => fs.statSync(p).isDirectory())
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
    : [];
  const backupRoot = stamps[0];
  if (!backupRoot) throw new Error(`No backup found under ${backupBase}`);

  // Keyed by `${part}:${normalizedTitle}` — titles can repeat across parts
  // (e.g. "Enterprise Risk Management (ERM)" exists in both), and sources must not cross-wire.
  const docxByTitle = new Map<string, { file: string; tables: string[][][] }>();
  // Part 1's 7.1 document has no title paragraph (it opens with the Learning Objective
  // line), so it can only be matched by its file stem within Part 1.
  const STEM_OVERRIDES: Record<string, string> = { "7.1": "Cost Classification & Behavior" };
  for (const part of ["cma-part-1", "cma-part-2"]) {
    for (const f of listFiles(path.join(backupRoot, `${part}-desktop`), ".docx")) {
      try {
        const parsed = await parseDocx(f);
        const entry = { file: f, tables: parsed.tables };
        if (parsed.title) docxByTitle.set(`${part}:${normalizeTitle(parsed.title)}`, entry);
        const stem = path.basename(f, ".docx");
        if (part === "cma-part-1" && STEM_OVERRIDES[stem]) {
          docxByTitle.set(`${part}:${normalizeTitle(STEM_OVERRIDES[stem])}`, entry);
        }
      } catch { /* skip unreadable */ }
    }
  }

  const txtByTitle = new Map<string, string>();
  for (const [part, root] of [["cma-part-1", "scripts/part1-text/Content"], ["cma-part-2", "scripts/part2-text/Content"]] as const) {
    for (const f of listFiles(root, ".txt")) {
      const text = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
      const first = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)[0] ?? "";
      txtByTitle.set(`${part}:${normalizeTitle(first.replace(/^\d+(\.\d+)*\s+/, ""))}`, text);
    }
  }

  const topics = await prisma.topic.findMany({
    where: { chapter: { book: { certification: { slug: "cma" } } } },
    select: { id: true, title: true, richContent: true, chapter: { select: { book: { select: { title: true } } } } },
    orderBy: { title: "asc" },
  });

  // Backup before any writes.
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(process.env.TEMP ?? "", "cma-rich-backup");
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `${stamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(topics.map((t) => ({ id: t.id, title: t.title, richContent: t.richContent })), null, 1));
  console.log(`backup=${backupFile} topics=${topics.length}`);

  const fuzzy = (map: Map<string, any>, title: string, part: string) => {
    const key = `${part}:${normalizeTitle(title)}`;
    if (map.has(key)) return map.get(key);
    const bare = normalizeTitle(title);
    const hits = [...map.entries()]
      .filter(([k]) => k.startsWith(`${part}:`) && (k.slice(part.length + 1).includes(bare) || bare.includes(k.slice(part.length + 1))));
    return hits.length === 1 ? hits[0][1] : null;
  };

  let addedSummary = 0, addedTbs = 0, alreadyOk = 0;
  const problems: string[] = [];

  for (const t of topics) {
    const rich: any = t.richContent ?? {};
    const next: any = { ...rich };
    let changed = false;
    const part = t.chapter.book.title.includes("Part 2") ? "cma-part-2" : "cma-part-1";

    if (!rich.finalSummary?.blocks?.length) {
      const doc = fuzzy(docxByTitle, t.title, part);
      const table = doc ? finalSummaryTable(doc.tables) : null;
      if (table) {
        next.finalSummary = {
          blocks: [{ id: "final-summary-table", kind: "table", title: "Final Summary", columns: table.columns, rows: table.rows }],
        };
        addedSummary++;
        changed = true;
      } else {
        problems.push(`finalSummary not found: ${t.title}`);
      }
    }

    if (!rich.tbsPractice?.prompt) {
      const txt = fuzzy(txtByTitle, t.title, part);
      const tbs = txt ? parseTbs(txt) : null;
      if (tbs) {
        next.tbsPractice = tbs;
        addedTbs++;
        changed = true;
      } else if (txt && /Q\d+\s*\([^)]*Mini-Essay/.test(txt)) {
        problems.push(`tbsPractice parse failed (source has essay): ${t.title}`);
      }
      // else: the source document genuinely has no TBS essay (MCQ-only Quick Check) — nothing to add.
    }

    if (!changed) { alreadyOk++; continue; }
    if (APPLY) {
      await prisma.topic.update({ where: { id: t.id }, data: { richContent: next as never } });
    }
  }

  console.log(`\nmode=${APPLY ? "apply" : "dry-run"} addedFinalSummary=${addedSummary} addedTbs=${addedTbs} unchanged=${alreadyOk} topics=${topics.length}`);
  console.log(`problems=${problems.length}`);
  for (const p of problems.slice(0, 20)) console.log(`  ${p}`);
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
