/**
 * Imports CMA Part 1 per-topic MCQ files (scripts/part1-text/Question) into the question bank.
 *
 * - Maps each file to its DB topic via the mirrored Content file's title (normalized match
 *   against CMA Part 1 book topics). Unmatched files are reported, never guessed.
 * - Two source formats are handled:
 *     A: "Q1 (Conceptual): stem A) .. B) .. C) .. D) .. ? Answer: B Explanation: .."
 *     B: "Q1. stem A) .. D) .. Ans: B | Exp: .."
 * - Option order is deterministically shuffled per question (source answers sit at B ~90%);
 *   grading is by option TEXT so this is content-neutral. Letter references inside explanations
 *   ("Option B", "(C)", "B is incorrect"...) are remapped through the same permutation.
 * - Idempotent: questions whose normalized text already exists in the bank are skipped.
 *
 * Run:  npx tsx scripts/import-part1-questions.mts [--dry-run]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const DRY_RUN = process.argv.includes("--dry-run");
const TEXT_ROOT = join("scripts", "part2-text");
const CREATED_BY = "import:part2q";

type ParsedQ = {
  stem: string;
  options: string[];
  answerIndex: number; // 0=A
  explanation: string;
  tag: string | null;
  qNum: number;
};
type Failure = { file: string; qNum: number | null; reason: string; snippet: string };

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
}
function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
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
  out = out.replace(/\b(ans(?:wer)?)(\s*[:.]\s*)([A-D])\b/gi, (_m, word, sep, letter) => `${word}${sep}${swap(letter)}`);
  out = out.replace(/\b(option|choice|answer)(\s+is\s+|\s+)([A-D])\b/gi, (_m, word, sep, letter) => `${word}${sep}${swap(letter)}`);
  out = out.replace(/\b([A-D])\s+(is incorrect|is wrong|is correct)\b/gi, (_m, letter, rest) => `${swap(letter)} ${rest}`);
  out = out.replace(/\(([A-D])\)/g, (_m, letter) => `(${swap(letter)})`);
  out = out.replace(/(?<![(\w&])([A-D])\)\s/g, (_m, letter) => `${swap(letter)}) `);
  return out;
}

function parseChunk(chunk: string, qNum: number, tag: string | null, failures: Failure[], file: string): ParsedQ | null {
  type Mark = { letter: string; start: number; textStart: number };
  const marks: Mark[] = [];
  for (const m of chunk.matchAll(/([A-D])[).](\s+|$)/g)) {
    marks.push({ letter: m[1], start: m.index, textStart: m.index + m[0].length });
  }
  const ansRe = /Ans(?:wer)?\s*[:.]?\s*([A-D])/i;
  // Try A-candidates from LAST to FIRST (real options sit just before the Answer marker;
  // stems sometimes quote an option letter earlier). A sequence wins only if an
  // Ans/Answer marker follows its D option.
  for (let ai = marks.length - 1; ai >= 0; ai--) {
    if (marks[ai].letter !== "A") continue;
    let cursor = ai;
    const seq: Mark[] = [marks[ai]];
    for (const want of ["B", "C", "D"]) {
      const next = marks.slice(cursor + 1).find((x) => x.letter === want);
      if (!next) break;
      seq.push(next);
      cursor = marks.indexOf(next);
    }
    if (seq.length < 2) continue;
    const lastMark = seq[seq.length - 1];
    const tail = chunk.slice(lastMark.textStart);
    const ansMatch = ansRe.exec(tail);
    if (!ansMatch) continue;
    const answerIndex = ansMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (answerIndex >= seq.length) continue;
    const lastText = tail.slice(0, ansMatch.index).replace(/[\s?|]+$/, "").trim();
    // Short sequences (True/False AB, ABC) are legitimate only when no further option
    // marker hides inside the last option's text (that would mean a malformed chunk).
    if (seq.length < 4 && /[A-D][).]\s/.test(lastText)) continue;
    const stem = chunk.slice(0, seq[0].start).replace(/[\s?:]+$/, "").trim();
    const options = seq.map((mk, idx) =>
      idx < seq.length - 1 ? chunk.slice(mk.textStart, seq[idx + 1].start).trim() : lastText,
    );
    let explanation = tail.slice(ansMatch.index + ansMatch[0].length).trim();
    explanation = explanation.replace(/^\s*\|?\s*(Explanation|Exp)\s*:\s*/i, "").trim();
    if (!stem || options.some((o) => !o)) continue;
    return { stem, options, answerIndex, explanation, tag, qNum };
  }
  failures.push({ file, qNum, reason: "no complete option sequence (AB/ABC/ABCD) before Answer marker", snippet: chunk.slice(0, 160) });
  return null;
}

function parseQuestions(text: string, file: string, failures: Failure[]): ParsedQ[] {
  const startRe = /(?:^|\n)\s*Q(\d+)\s*(?:\(([^)]+)\))?\s*[:.]\s*/g;
  const starts = [...text.matchAll(startRe)];
  const out: ParsedQ[] = [];
  for (let i = 0; i < starts.length; i++) {
    const match = starts[i];
    const chunkStart = match.index + match[0].length;
    const chunkEnd = i + 1 < starts.length ? starts[i + 1].index : text.length;
    const chunk = text.slice(chunkStart, chunkEnd).trim();
    const parsed = parseChunk(chunk, Number(match[1]), match[2] ?? null, failures, file);
    if (parsed) out.push(parsed);
  }
  return out;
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

// Filled after DB load; contentTitleFor (defined above) consults it when scanning headers.
const topicByTitleForMatch = new Map<string, unknown>();

const digitKeyUses: string[] = [];

function titleFromContentTxt(p: string): string | null {
  try {
    const lines = readFileSync(p, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 8)) {
      const m = /^\d+(\.\d+)*\s+(.+)$/.exec(line);
      if (m) return m[2].trim();
    }
    for (const line of lines.slice(0, 40)) {
      const cleaned = line.replace(/^[\p{Extended_Pictographic}\s•·*-]+/u, "").replace(/^\d+(\.\d+)*\s+/, "").trim();
      if (cleaned && topicByTitleForMatch.has(normalizeTitle(cleaned))) return cleaned;
    }
    return lines[0]?.replace(/^\d+(\.\d+)*\s+/, "").trim() || null;
  } catch {
    return null;
  }
}

function contentTitleFor(questionTxtPath: string): string | null {
  // Question\Section N Q\<file>.txt -> Content\Section N\<file>.txt
  const rel = relative(join(TEXT_ROOT, "Questions"), questionTxtPath);
  const parts = rel.split(/[\\/]/);
  if (parts.length < 2) return null;
  const sectionFolder = parts[0].replace(/\s+Q$/, "");
  const fileName = parts[parts.length - 1];
  const contentDir = join(TEXT_ROOT, "Content", sectionFolder);
  // 1) Exact mirrored counterpart.
  const exact = titleFromContentTxt(join(contentDir, fileName));
  if (exact) return exact;
  // 2) Digit-key fallback (handles typos like Content "5..1.txt" for question "5.1.txt").
  const stemKey = fileName.replace(/\.txt$/, "").replace(/[^0-9]/g, "");
  try {
    for (const f of readdirSync(contentDir)) {
      if (f.replace(/\.txt$/, "").replace(/[^0-9]/g, "") === stemKey) {
        const t = titleFromContentTxt(join(contentDir, f));
        if (t) {
          digitKeyUses.push(`${rel} -> Content/${sectionFolder}/${f} ("${t}")`);
          return t;
        }
      }
    }
  } catch { /* fall through */ }
  return null;
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();

const cma = await prisma.certification.findUnique({ where: { slug: "cma" }, select: { id: true } });
if (!cma) throw new Error("CMA certification not found");
const part1Topics = await prisma.topic.findMany({
  where: { chapter: { book: { certificationId: cma.id, title: { contains: "Part 2" } } } },
  select: { id: true, title: true, order: true, chapter: { select: { order: true } } },
});
part1Topics.sort((a, b) => (a.chapter.order - b.chapter.order) || (a.order - b.order));
const topicByTitle = new Map(part1Topics.map((t) => [normalizeTitle(t.title), t]));
for (const [k, v] of topicByTitle) topicByTitleForMatch.set(k, v);
console.log(`Part 1 topics in DB: ${part1Topics.length}`);

const existingTexts = new Set<string>();
for (const q of await prisma.question.findMany({ select: { question: true } })) {
  existingTexts.add(normalize(q.question));
}
console.log(`existing questions: ${existingTexts.size}`);

const questionFiles = listTxtFiles(join(TEXT_ROOT, "Questions"));
console.log(`question files: ${questionFiles.length}`);

// Misfiled question sets whose filename mirror points at the wrong Content topic.
// Titles are taken from the CONTENT file that actually matches the questions' theme.
const TITLE_OVERRIDES: Record<string, string> = {
  "Questions\\Section 4 Q\\7.9.txt": "Content\\Section 4\\7.1.txt", // ERM questions -> ERM topic (Content 7.9 is BCP)
  "Questions\\Section 4 Q\\7.10.txt": "Content\\Section 3\\6.6.txt", // Strategic Decision Frameworks (Content 7.10 is Fraud)
  "Questions\\Section 2 Q\\4.1A.txt": "Content\\Section 2\\4.1.txt", // empty variant file -> Capital Budgeting Framework topic
};
const overrideUses: string[] = [];

const failures: Failure[] = [];
const unmatched: string[] = [];
const rows: Array<Record<string, unknown>> = [];
const seenInRun = new Set<string>();
let parsedTotal = 0;
let skippedDupe = 0;
const letterDist: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
const remapSamples: string[] = [];

for (const file of questionFiles) {
  const relFile = relative(TEXT_ROOT, file);
  const overrideRel = TITLE_OVERRIDES[relFile];
  const title = overrideRel
    ? titleFromContentTxt(join(TEXT_ROOT, overrideRel))
    : contentTitleFor(file);
  const topic = title ? topicByTitle.get(normalizeTitle(title)) : undefined;
  if (overrideRel && topic) overrideUses.push(`${relFile} -> "${topic.title}" (override via ${overrideRel})`);
  if (!topic) {
    unmatched.push(`${relFile} (content title: ${title ?? "(none)"})`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const parsed = parseQuestions(text, relFile, failures);
  parsedTotal += parsed.length;
  for (const q of parsed) {
    const key = normalize(q.stem);
    if (existingTexts.has(key) || seenInRun.has(key)) {
      skippedDupe++;
      continue;
    }
    seenInRun.add(key);
    const { newOptions, letterMap, order } = shuffleOptions(q.stem, q.options);
    const newAnswerIndex = order.indexOf(q.answerIndex);
    letterDist[newAnswerIndex] = (letterDist[newAnswerIndex] ?? 0) + 1;
    const explanation = remapExplanationLetters(q.explanation, letterMap);
    if (remapSamples.length < 3 && explanation !== q.explanation) {
      remapSamples.push(`[${relFile} Q${q.qNum}] BEFORE: ${q.explanation.slice(0, 220)}\n  AFTER: ${explanation.slice(0, 220)}`);
    }
    rows.push({
      question: q.stem,
      options: newOptions,
      correctAnswer: q.options[q.answerIndex],
      explanation: explanation || null,
      difficulty: "MEDIUM",
      problemType: q.tag && /calc/i.test(q.tag) ? "CALCULATION" : q.tag && /concept/i.test(q.tag) ? "CONCEPTUAL" : null,
      type: "MCQ",
      topicId: topic.id,
      certificationId: cma.id,
      isPublished: true,
      createdBy: CREATED_BY,
    });
  }
}

console.log(`\nparsed: ${parsedTotal} | new rows: ${rows.length} | skipped dupes: ${skippedDupe} | parse failures: ${failures.length}`);
console.log(`answer-letter distribution after shuffle: A=${letterDist[0]} B=${letterDist[1]} C=${letterDist[2]} D=${letterDist[3]}`);
console.log(`unmatched files: ${unmatched.length}`);
for (const u of unmatched.slice(0, 10)) console.log(`  UNMATCHED: ${u}`);
console.log(`digit-key fallbacks used: ${digitKeyUses.length}`);
for (const u of digitKeyUses) console.log(`  DIGITKEY: ${u}`);
console.log(`title overrides used: ${overrideUses.length}`);
for (const u of overrideUses) console.log(`  OVERRIDE: ${u}`);
for (const f of failures.slice(0, 10)) console.log(`  FAIL ${f.file} Q${f.qNum}: ${f.reason} :: ${f.snippet}`);
for (const s of remapSamples) console.log(`\nREMAP SAMPLE ${s}`);

if (!DRY_RUN) {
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
