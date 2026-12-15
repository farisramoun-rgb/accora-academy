/**
 * Imports CPA MCQ docx files (Desktop\Accounting Platform\CPA\MCQs\<SECTION>\C.T.docx)
 * into the question bank.
 *
 * - Maps each file to its DB topic by (book slug, chapter order, topic order) from the
 *   filename. Unmatched files are reported, never guessed.
 * - One question per paragraph, in three layouts found in the sources:
 *     "1. stem A. .. B. .. C. .. D. .. Answer: B Explanation: .."   (spaced)
 *     "1. stemA) ..B) ..C) ..D) ..Answer: BExplanation: .."          (tight)
 *     "Q1. stemA) .."                                                (Q-prefixed)
 *   Section-header paragraphs between questions are ignored.
 * - Option order is deterministically shuffled per question (source answers skew to
 *   B); grading is by option TEXT; letter references in explanations are remapped.
 * - Idempotent: questions whose normalized stem already exists in the bank are skipped.
 *
 * Run:  pnpm exec tsx scripts/import-cpa-mcqs.mts [--dry-run] [--root <dir>]
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

config({ path: ".env.production", override: true });

const DRY_RUN = process.argv.includes("--dry-run");
const rootIdx = process.argv.indexOf("--root");
const MCQ_ROOT = rootIdx !== -1 ? process.argv[rootIdx + 1] : "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\MCQs";
const CREATED_BY = "import:cpa-mcq";

type ParsedQ = {
  stem: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  tag: string | null;
  qNum: number;
};
type Failure = { file: string; qNum: number | null; reason: string; snippet: string };

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
}
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 4)) >>> 0) / 4294967296;
  };
}

/** Deterministic per-question shuffle; returns remapped options + oldIndex->newLetter map. */
function shuffleOptions(stem: string, options: string[]) {
  const rand = mulberry32(hashString(stem));
  const order = options.map((_, i) => i);
  for (let j = order.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [order[j], order[k]] = [order[k], order[j]];
  }
  const newOptions = order.map((idx) => options[idx]);
  const letterMap: Record<string, string> = {};
  order.forEach((oldIdx, newIdx) => {
    letterMap[String.fromCharCode(65 + oldIdx)] = String.fromCharCode(65 + newIdx);
  });
  return { newOptions, letterMap, order };
}

/** Rewrite option-letter references in an explanation through the shuffle permutation. */
function remapExplanationLetters(text: string, letterMap: Record<string, string>): string {
  let out = text;
  const swap = (letter: string) => letterMap[letter.toUpperCase()] ?? letter;
  out = out.replace(/\b(option|choice|answer)(\s+is)?\s+([A-D])\b/gi, (_m, word, isPart, letter) =>
    `${word}${isPart ?? " "}${swap(letter)}`,
  );
  out = out.replace(/\b([A-D])\s+(is incorrect|is wrong|is correct)\b/gi, (_m, letter, rest) => `${swap(letter)} ${rest}`);
  out = out.replace(/\(([A-D])\)/g, (_m, letter) => `(${swap(letter)})`);
  out = out.replace(/(?<![(\w&])([A-D])\)\s/g, (_m, letter) => `${swap(letter)}) `);
  return out;
}

function cleanText(s: string): string {
  return s.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function parseChunk(chunk: string, qNum: number, tag: string | null, failures: Failure[], file: string): ParsedQ | null {
  type Mark = { letter: string; start: number; textStart: number };
  // Colon-anchored first: tight-format files glue "Answer:" straight onto option text
  // ("…Ethics RulingsAnswer: BExplanation:…") with no word boundary before it.
  const ansRe = /(?:Answer|Ans)\*{0,2}\s*:\s*\*{0,2}\s*([A-D])|\bAns(?:wer)?\s*[:.]?\s*([A-D])/i;
  const ansMatch = ansRe.exec(chunk);
  if (!ansMatch) {
    failures.push({ file, qNum, reason: "no Answer marker", snippet: chunk.slice(0, 180) });
    return null;
  }
  const answerLetter = (ansMatch[1] ?? ansMatch[2]).toUpperCase();
  const head = chunk.slice(0, ansMatch.index);

  const marks: Mark[] = [];
  // Option markers: spaced ("A. text") or tight ("A)text" / "...textA)text").
  for (const m of head.matchAll(/([A-E])[).](?=\s|$|[^a-z])/g)) {
    marks.push({ letter: m[1], start: m.index, textStart: m.index + m[0].length });
  }

  // Try 5/4/3/2-option sequences ending at the Answer marker (sources mix 4-option
  // questions with True/False pairs and occasional 3-option items). A-candidates are
  // tried from last to first (stems sometimes quote an option letter earlier).
  for (const len of [5, 4, 3, 2]) {
    const letters = ["A", "B", "C", "D", "E"].slice(0, len);
    if (answerLetter.charCodeAt(0) - 65 >= len) continue;
    for (let ai = marks.length - 1; ai >= 0; ai--) {
      if (marks[ai].letter !== "A") continue;
      let cursor = ai;
      const seq: Mark[] = [marks[ai]];
      for (const want of letters.slice(1)) {
        const next = marks.slice(cursor + 1).find((x) => x.letter === want);
        if (!next) break;
        seq.push(next);
        cursor = marks.indexOf(next);
      }
      if (seq.length !== len) continue;
      const stem = cleanText(head.slice(0, seq[0].start));
      const options = seq.map((mark, i) =>
        cleanText(head.slice(mark.textStart, i + 1 < seq.length ? seq[i + 1].start : head.length)),
      );
      if (!stem || options.some((o) => !o)) continue;
      let explanation = cleanText(chunk.slice(ansMatch.index + ansMatch[0].length));
      explanation = explanation.replace(/^\s*\|?\s*(Explanation|Exp)\s*:\s*/i, "").trim();
      return { stem, options, answerIndex: answerLetter.charCodeAt(0) - 65, explanation, tag, qNum };
    }
  }
  failures.push({ file, qNum, reason: "no complete option sequence before Answer marker", snippet: chunk.slice(0, 180) });
  return null;
}

const QUESTION_START = /^\s*(?:Q\s*)?(\d+)\s*(?:\(([^)]+)\))?\s*[.)]\s*/;

async function docxParagraphs(filePath: string): Promise<string[]> {
  const zip = await JSZip.loadAsync(fs.readFileSync(filePath));
  const doc = (await zip.file("word/document.xml")?.async("string")) ?? "";
  const body = (doc.match(/<w:body>([\s\S]*)<\/w:body>/) || [])[1] ?? doc;
  const paras = body.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
  return paras
    .map((p) => cleanText([...p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join("")))
    .filter(Boolean);
}

const { prisma } = await import("../lib/prisma.ts");

const cpa = await prisma.certification.findUnique({ where: { slug: "cpa" }, select: { id: true } });
if (!cpa) throw new Error("CPA certification not found");

const topics = await prisma.topic.findMany({
  where: { chapter: { book: { certificationId: cpa.id } } },
  select: {
    id: true,
    title: true,
    order: true,
    chapter: { select: { order: true, book: { select: { slug: true, title: true } } } },
  },
});
const topicByKey = new Map<string, { id: string; title: string }>();
for (const t of topics) {
  const slug = (t.chapter.book.slug ?? t.chapter.book.title).toLowerCase();
  topicByKey.set(`${slug}:${t.chapter.order}.${t.order}`, t);
}
console.log(`CPA topics in DB: ${topics.length}`);

const existingTexts = new Set<string>();
for (const q of await prisma.question.findMany({ select: { question: true } })) {
  existingTexts.add(normalize(q.question));
}
console.log(`existing questions in bank: ${existingTexts.size}`);

const files: string[] = [];
for (const section of fs.readdirSync(MCQ_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const f of fs.readdirSync(path.join(MCQ_ROOT, section.name))) {
    if (f.toLowerCase().endsWith(".docx") && !f.startsWith("~$")) files.push(path.join(MCQ_ROOT, section.name, f));
  }
}
files.sort();
console.log(`MCQ files: ${files.length}`);

const failures: Failure[] = [];
const unmatched: string[] = [];
const rows: Array<Record<string, unknown>> = [];
const seenInRun = new Set<string>();
let parsedTotal = 0;
let skippedDupe = 0;
const letterDist: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
const perSection = new Map<string, number>();

for (const file of files) {
  const relFile = path.relative(MCQ_ROOT, file);
  const m = /^([^\\/\s]+)[\\/](\d+)\.(\d+)\.docx$/i.exec(relFile);
  if (!m) {
    unmatched.push(`${relFile} (filename does not match SECTION\\C.T.docx)`);
    continue;
  }
  const topic = topicByKey.get(`${m[1].toLowerCase()}:${Number(m[2])}.${Number(m[3])}`);
  if (!topic) {
    unmatched.push(`${relFile} (no DB topic for ${m[1]} ${m[2]}.${m[3]})`);
    continue;
  }

  const paragraphs = await docxParagraphs(file).catch((e) => {
    failures.push({ file: relFile, qNum: null, reason: `docx read failed: ${String(e).slice(0, 120)}`, snippet: "" });
    return [] as string[];
  });

  for (const para of paragraphs) {
    const start = QUESTION_START.exec(para);
    if (!start) continue;
    const chunk = para.slice(start[0].length).trim();
    const parsedQ = parseChunk(chunk, Number(start[1]), start[2] ?? null, failures, relFile);
    if (!parsedQ) continue;
    parsedTotal++;
    const key = normalize(parsedQ.stem);
    if (existingTexts.has(key) || seenInRun.has(key)) {
      skippedDupe++;
      continue;
    }
    seenInRun.add(key);
    const { newOptions, letterMap, order } = shuffleOptions(parsedQ.stem, parsedQ.options);
    const newAnswerIndex = order.indexOf(parsedQ.answerIndex);
    letterDist[newAnswerIndex] = (letterDist[newAnswerIndex] ?? 0) + 1;
    const explanation = remapExplanationLetters(parsedQ.explanation, letterMap);
    perSection.set(m[1].toUpperCase(), (perSection.get(m[1].toUpperCase()) ?? 0) + 1);
    rows.push({
      question: parsedQ.stem,
      options: newOptions,
      correctAnswer: parsedQ.options[parsedQ.answerIndex],
      explanation: explanation || null,
      difficulty: "MEDIUM",
      problemType:
        parsedQ.tag && /calc/i.test(parsedQ.tag) ? "CALCULATION" : parsedQ.tag && /concept/i.test(parsedQ.tag) ? "CONCEPTUAL" : null,
      type: "MCQ",
      topicId: topic.id,
      certificationId: cpa.id,
      isPublished: true,
      createdBy: CREATED_BY,
    });
  }
}

console.log(`\nparsed: ${parsedTotal} | new rows: ${rows.length} | skipped dupes: ${skippedDupe} | parse failures: ${failures.length}`);
console.log(`answer-letter distribution after shuffle: A=${letterDist[0]} B=${letterDist[1]} C=${letterDist[2]} D=${letterDist[3]}`);
console.log(`per section new rows: ${[...perSection.entries()].map(([k, v]) => `${k}=${v}`).join(", ")}`);
console.log(`unmatched files: ${unmatched.length}`);
for (const u of unmatched.slice(0, 15)) console.log(`  UNMATCHED: ${u}`);
for (const f of failures.slice(0, 15)) console.log(`  FAIL ${f.file} Q${f.qNum}: ${f.reason} :: ${f.snippet}`);

if (!DRY_RUN) {
  // Back up the pre-existing CPA questions (small set) before writing.
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.env.TEMP ?? ".", "cpa-rich-backup");
  fs.mkdirSync(outDir, { recursive: true });
  const existing = await prisma.question.findMany({ where: { certificationId: cpa.id } });
  const backupFile = path.join(outDir, `cpa-questions-before-mcq-import-${stamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(existing, null, 2));
  console.log(`\nbackup → ${backupFile} (${existing.length} rows)`);

  let created = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const slice = rows.slice(i, i + 500);
    const res = await prisma.question.createMany({ data: slice as never });
    created += res.count;
    console.log(`created ${created}/${rows.length}`);
  }
  console.log(`DONE created=${created}`);
} else {
  console.log("\n[dry-run] no rows written");
}
await prisma.$disconnect();
