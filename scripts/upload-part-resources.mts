/**
 * Uploads CMA topic note files (.docx from Content folders) into private-resources/
 * and registers them as topic attachments (REFERENCE_CARD), served via
 * /api/resources/<id> behind auth + plan entitlement checks.
 *
 * Mapping: extracted Content txt title -> DB topic (per-part book). Idempotent:
 * copies overwrite, attachment rows deduped by (topicId, url).
 *
 * Run: npx tsx scripts/upload-part-resources.mts [--dry-run]
 */
import { readFileSync, readdirSync, statSync, copyFileSync, mkdirSync } from "node:fs";
import { join, relative, basename } from "node:path";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const DRY_RUN = process.argv.includes("--dry-run");

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function extractTitle(txtPath: string, knownTitles: Set<string>): string | null {
  try {
    const lines = readFileSync(txtPath, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 8)) {
      const m = /^\d+(\.\d+)*\s+(.+)$/.exec(line);
      if (m) return m[2].trim();
    }
    for (const line of lines.slice(0, 40)) {
      const cleaned = line.replace(/^[\p{Extended_Pictographic}\s•·*-]+/u, "").replace(/^\d+(\.\d+)*\s+/, "").trim();
      if (cleaned && knownTitles.has(normalizeTitle(cleaned))) return cleaned;
    }
    return lines[0]?.replace(/^\d+(\.\d+)*\s+/, "").trim() || null;
  } catch {
    return null;
  }
}
function listTxtFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTxtFiles(full));
    else if (entry.endsWith(".txt")) out.push(full);
  }
  return out.sort();
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();

const PARTS = [
  {
    label: "cma-part-1",
    textRoot: join("scripts", "part1-text"),
    desktopRoot: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CMA\\CMA PART 1",
    bookMatch: "Part 1",
  },
  {
    label: "cma-part-2",
    textRoot: join("scripts", "part2-text"),
    desktopRoot: "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CMA\\CMA PART 2",
    bookMatch: "Part 2",
  },
];

let copied = 0;
let created = 0;
let skippedExisting = 0;
const problems: string[] = [];
const fuzzyUses: string[] = [];
const chapterUses: string[] = [];
// Content files with no matching DB topic get attached at chapter level instead.
// 4.1A is a stray duplicate of a Part 1 topic (Incremental Cash Flow Analysis) —
// park it under Part 2's Capital Budgeting Framework chapter.
const CHAPTER_OVERRIDES: Record<string, string> = {
  "cma-part-2:Section 2\\4.1A.txt": "Capital Budgeting Framework",
};
// Content files whose extracted title cannot reach their DB topic by exact/fuzzy match.
const TOPIC_OVERRIDES: Record<string, string> = {
  "cma-part-1:Section 4\\7.1.txt": "Cost Classification & Behavior",
};
const overrideUses: string[] = [];

for (const part of PARTS) {
  const topics = await prisma.topic.findMany({
    where: { chapter: { book: { title: { contains: part.bookMatch }, certification: { slug: "cma" } } } },
    select: { id: true, title: true, slug: true, chapterId: true },
  });
  const byTitle = new Map(topics.map((t) => [normalizeTitle(t.title), t]));
  const knownTitles = new Set(byTitle.keys());
  console.log(`${part.label}: ${topics.length} topics`);

  const contentTxts = listTxtFiles(join(part.textRoot, "Content"));
  for (const txtPath of contentTxts) {
    const rel = relative(join(part.textRoot, "Content"), txtPath); // e.g. Section 1\1.1.txt
    const title = extractTitle(txtPath, knownTitles);
    const dictKey = `${part.label}:${rel}`;
    let topic = title ? byTitle.get(normalizeTitle(title)) : undefined;
    const topicOverride = TOPIC_OVERRIDES[dictKey];
    if (!topic && topicOverride) {
      topic = byTitle.get(normalizeTitle(topicOverride));
      if (topic) overrideUses.push(`${part.label} ${rel} -> "${topic.title}" (topic override)`);
    }
    const chapterOverride = !topic ? CHAPTER_OVERRIDES[dictKey] : undefined;
    if (!topic && !chapterOverride && title) {
      const nt = normalizeTitle(title);
      const fuzzy = topics.filter((t) => {
        const dt = normalizeTitle(t.title);
        return dt && (nt.includes(dt) || dt.includes(nt));
      });
      if (fuzzy.length === 1) {
        topic = fuzzy[0];
        fuzzyUses.push(`${part.label} ${rel} -> "${topic.title}" (fuzzy from "${title}")`);
      }
    }
    const srcDocx = join(part.desktopRoot, "Content", rel.replace(/\.txt$/, ".docx"));
    let destRel: string;
    let attachTarget: { topicId: string } | { chapterId: string };
    let label: string;
    if (topic) {
      destRel = `${part.label}/${topic.slug}.docx`;
      attachTarget = { topicId: topic.id };
      label = `${topic.title} — Notes`;
    } else {
      const anchorTitle = CHAPTER_OVERRIDES[`${part.label}:${rel}`];
      const anchor = anchorTitle ? topics.find((t) => normalizeTitle(t.title) === normalizeTitle(anchorTitle)) : undefined;
      if (!anchor) {
        problems.push(`${part.label} ${rel}: no DB topic for title "${title ?? "(none)"}"`);
        continue;
      }
      const stem = basename(rel, ".txt").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      destRel = `${part.label}/${stem}.docx`;
      attachTarget = { chapterId: anchor.chapterId };
      label = anchorTitle ? `${anchorTitle} — ${title ?? "Notes"}` : (title ?? "Notes");
      chapterUses.push(`${part.label} ${rel} -> chapter of "${anchor.title}"`);
    }
    const destAbs = join("private-resources", destRel);
    try {
      statSync(srcDocx);
    } catch {
      problems.push(`${part.label} ${rel}: source docx missing (${srcDocx})`);
      continue;
    }
    if (!DRY_RUN) {
      mkdirSync(join("private-resources", part.label), { recursive: true });
      copyFileSync(srcDocx, destAbs);
    }
    copied++;

    const existing = await prisma.attachment.findFirst({
      where: { url: destRel, ...attachTarget },
      select: { id: true },
    });
    if (existing) { skippedExisting++; continue; }
    if (!DRY_RUN) {
      await prisma.attachment.create({
        data: {
          kind: "REFERENCE_CARD",
          label,
          url: destRel,
          order: 0,
          ...attachTarget,
        },
      });
      created++;
    }
  }
}

console.log(`\ncopied files: ${copied} | attachments created: ${created} | already existed: ${skippedExisting}`);
console.log(`fuzzy title matches: ${fuzzyUses.length}`);
for (const u of fuzzyUses) console.log(`  FUZZY: ${u}`);
console.log(`chapter-level attachments: ${chapterUses.length}`);
for (const u of chapterUses) console.log(`  CHAPTER: ${u}`);
console.log(`topic overrides used: ${overrideUses.length}`);
for (const u of overrideUses) console.log(`  TOPIC-OVERRIDE: ${u}`);
console.log(`problems: ${problems.length}`);
for (const prob of problems.slice(0, 20)) console.log(`  PROBLEM: ${prob}`);
if (DRY_RUN) console.log("[dry-run] nothing written");
await prisma.$disconnect();
