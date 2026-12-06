/**
 * Imports the 30 CMA Part 1 MOKA mock exams (scripts/part1-text/MOKA):
 * - Section 1 (100 MCQs + table answer key) -> published bank questions (cert-level, shuffled,
 *   explanation letters remapped), deduped by normalized text.
 * - Section 2 (4 cases x CBQs + solution key) -> published TBS questions
 *   (tbsScenario = case narrative, tbsTasks = [{prompt, answer}]).
 * - One published ExamTemplate per mock: pool = its MCQs + cases, timeLimit 240 (4h),
 *   questionCount = pool size so every question is served (MCQs first, cases after — see
 *   startTemplate ordering).
 *
 * Idempotent: templates matched by title; questions deduped by normalized text.
 *
 * Run:  npx tsx scripts/import-moka-part1.mts [--dry-run]
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const DRY_RUN = process.argv.includes("--dry-run");
const CREATED_BY = "import:part2moka";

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
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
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
function remapExplanationLetters(text: string, letterMap: Record<string, string>): string {
  let out = text;
  const swap = (letter: string) => letterMap[letter.toUpperCase()] ?? letter;
  out = out.replace(/\b(option|choice|answer)(\s+is)?\s+([A-D])\b/gi, (_m, word, isPart, letter) => `${word}${isPart ?? " "}${swap(letter)}`);
  out = out.replace(/\b([A-D])\s+(is incorrect|is wrong|is correct)\b/gi, (_m, letter, rest) => `${swap(letter)} ${rest}`);
  out = out.replace(/\(([A-D])\)/g, (_m, letter) => `(${swap(letter)})`);
  out = out.replace(/(?<![(\w&])([A-D])\)\s/g, (_m, letter) => `${swap(letter)}) `);
  return out;
}

type KeyRow = { num: number; answer: string; difficulty: string; explanation: string };

function difficultyFrom(cell: string): string {
  const c = cell.trim().toLowerCase();
  if (c === "e" || c.startsWith("easy")) return "EASY";
  if (c === "h" || c.startsWith("hard")) return "HARD";
  return "MEDIUM";
}

/** Table variants (6 cells/row): [Q, Ans, Topic, Difficulty, Trap, Explanation] or
 *  [Q, Ans, Diff, Topic, Trap, Explanation]. Difficulty is whichever of cells 3-4
 *  looks like a difficulty code. */
function parseTableKey(lines: string[], fromIdx: number, toIdx: number): Map<number, KeyRow> {
  const rows = new Map<number, KeyRow>();
  const seg = lines.slice(fromIdx, toIdx);
  const isRowStart = (i: number) => /^\d{1,3}$/.test(seg[i] ?? "") && /^[A-D]$/.test(seg[i + 1] ?? "");
  let i = 0;
  while (i < seg.length) {
    if (isRowStart(i)) {
      const num = Number(seg[i]);
      const answer = seg[i + 1];
      const rest = seg.slice(i + 2, i + 6);
      const diffCell = [/^[emh]$/i.test(rest[0] ?? "") ? rest[0] : /^[emh]$/i.test(rest[1] ?? "") ? rest[1] : rest[1] ?? ""];
      const difficulty = difficultyFrom(diffCell[0]);
      const explanation = rest.slice(3).join(" ").trim();
      rows.set(num, { num, answer, difficulty, explanation });
      i += 6;
      while (i < seg.length && !isRowStart(i)) i++;
    } else {
      i++;
    }
  }
  return rows;
}

/** Compact variant: "1-15: B, B, B, ... 16-30: ..." letter ranges, no explanations. */
function parseCompactRanges(text: string): Map<number, KeyRow> {
  const rows = new Map<number, KeyRow>();
  for (const m of text.matchAll(/(\d+)\s*-\s*(\d+)\s*:\s*([A-D][A-D,\s|]*?)(?=\s*\d+\s*-\s*\d+\s*:|$)/g)) {
    const start = Number(m[1]);
    const letters = m[3].match(/[A-D]/g) ?? [];
    letters.forEach((letter, idx) => {
      rows.set(start + idx, { num: start + idx, answer: letter, difficulty: "MEDIUM", explanation: "" });
    });
  }
  return rows;
}

/** Compact variant B: numbered letters "1.B 2.B 3.D ...". */
function parseNumberedCompact(text: string): Map<number, KeyRow> {
  const rows = new Map<number, KeyRow>();
  for (const m of text.matchAll(/\b(\d{1,3})\.([A-D])\b/g)) {
    rows.set(Number(m[1]), { num: Number(m[1]), answer: m[2], difficulty: "MEDIUM", explanation: "" });
  }
  return rows;
}

type Mcq = { num: number; stem: string; options: string[] };

function parseMcqChunk(chunk: string, num: number): Mcq | null {
  type Mark = { letter: string; start: number; textStart: number };
  const marks: Mark[] = [];
  for (const m of chunk.matchAll(/([A-D])[).]\s*/g)) {
    marks.push({ letter: m[1], start: m.index, textStart: m.index + m[0].length });
  }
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
    if (seq.length !== 4) continue;
    const stem = chunk.slice(0, seq[0].start).replace(/^\d{1,3}\.\s*/, "").replace(/[\s?:]+$/, "").trim();
    const options = [
      chunk.slice(seq[0].textStart, seq[1].start).trim(),
      chunk.slice(seq[1].textStart, seq[2].start).trim(),
      chunk.slice(seq[2].textStart, seq[3].start).trim(),
      chunk.slice(seq[3].textStart).trim(),
    ];
    if (stem && options.every(Boolean)) return { num, stem, options };
  }
  return null;
}

function parseMcqBody(body: string): Mcq[] {
  // State machine over lines: a question starts at a numbered line ("16. ...") or, when the
  // previous question already has all four options, at an unnumbered line containing options.
  // Handles numbered files, fully unnumbered ("randomized") files, and mixed files (02.txt
  // has 15 unnumbered questions followed by numbered 16-100).
  const rawLines = body.split(/\n/).map((l) => l.trim()).filter(Boolean);
  // Some files pack many questions into one giant paragraph (Mock 11: Q1-Q23 in one line).
  // Split only oversized lines at inline " N. " boundaries.
  const lines = rawLines.flatMap((l) => (l.length > 1500 ? l.split(/\s+(?=\d{1,3}\.\s*[A-Z(])/) : [l]));
  const chunks: Array<{ num: number; text: string }> = [];
  let current: { num: number; text: string } | null = null;
  let counter = 0;
  const flush = () => {
    if (current) chunks.push(current);
    current = null;
  };
  const hasAllOptions = (t: string) => /\bA[).]\s/.test(t) && /\bB[).]\s/.test(t) && /\bC[).]\s/.test(t) && /\bD[).]\s/.test(t);
  for (const line of lines) {
    const numbered = /^(\d{1,3})\.\s+/.exec(line);
    if (numbered) {
      flush();
      const num = Number(numbered[1]);
      counter = num;
      current = { num, text: line.slice(numbered[0].length) };
    } else if (current && hasAllOptions(current.text) && /\bA[).]\s/.test(line)) {
      flush();
      counter++;
      current = { num: counter, text: line };
    } else if (!current && /\bA[).]\s/.test(line)) {
      counter++;
      current = { num: counter, text: line };
    } else if (current) {
      current.text += " " + line;
    }
    // lines before the first question (pace notes etc.) are ignored
  }
  flush();
  const out: Mcq[] = [];
  for (const c of chunks) {
    const parsed = parseMcqChunk(c.text, c.num);
    if (parsed) out.push(parsed);
  }
  return out;
}

type Case = { title: string; narrative: string; tasks: Array<{ prompt: string; answer: string }> };

function splitCases(text: string): Array<{ heading: string; body: string }> {
  const re = /Case\s+(\d+)\s*:\s*([^\n]+)/g;
  const hits = [...text.matchAll(re)];
  const out: Array<{ heading: string; body: string }> = [];
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].index + hits[i][0].length;
    const end = i + 1 < hits.length ? hits[i + 1].index : text.length;
    out.push({ heading: hits[i][0].trim(), body: text.slice(start, end) });
  }
  return out;
}

function parseCbqs(body: string): Array<{ prompt: string; answer: string }> {
  const re = /CBQ\s*(\d+)\s*\.\s*/g;
  const hits = [...body.matchAll(re)];
  const tasks: Array<{ prompt: string; answer: string }> = [];
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].index + hits[i][0].length;
    const end = i + 1 < hits.length ? hits[i + 1].index : body.length;
    tasks.push({ prompt: body.slice(start, end).trim(), answer: "" });
  }
  return tasks;
}

function parseSolutions(text: string): Map<number, string> {
  const out = new Map<number, string>();
  const re = /CBQ\s*(\d+)\s*[:.]\s*/g;
  const hits = [...text.matchAll(re)];
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].index + hits[i][0].length;
    let end = i + 1 < hits.length ? hits[i + 1].index : text.length;
    const tail = text.slice(start, end);
    const caseIdx = tail.search(/\nCase\s+\d+\s*:/);
    if (caseIdx >= 0) end = start + caseIdx;
    out.set(Number(hits[i][1]), text.slice(start, end).trim());
  }
  return out;
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();

const cma = await prisma.certification.findUnique({ where: { slug: "cma" }, select: { id: true } });
if (!cma) throw new Error("CMA certification not found");

const existingByText = new Map<string, string>();
for (const q of await prisma.question.findMany({ select: { id: true, question: true } })) {
  existingByText.set(normalize(q.question), q.id);
}

const files = readdirSync(join("scripts", "part2-text", "MOKA")).filter((f) => f.endsWith(".txt")).sort();
console.log(`MOKA files: ${files.length}`);

let totalMcqCreated = 0;
let totalTbsCreated = 0;
let totalTemplates = 0;
const problems: string[] = [];

for (const file of files) {
  const mockNum = file.replace(".txt", "");
  const templateTitle = `MOKA CMA Part 2 — Mock ${mockNum}`;
  const text = readFileSync(join("scripts", "part2-text", "MOKA", file), "utf8");
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const s1BodyStart = lines.findIndex((l) => /^SECTION\s*1\b/i.test(l));
  const s2BodyStart = lines.findIndex((l) => /^SECTION\s*2\b/i.test(l));
  const deliverablesIdx = lines.findIndex((l) => /DELIVERABLES/i.test(l));
  const key1Start = deliverablesIdx >= 0 ? lines.findIndex((l, idx) => idx > deliverablesIdx && /answer key/i.test(l)) : -1;
  const key2Start = key1Start >= 0 ? lines.findIndex((l, idx) => idx > key1Start && l.length < 140 && /(section\s*2\b|case-based|^\d+\.)/i.test(l) && /(solution|explanation)/i.test(l)) : -1;
  if (s1BodyStart < 0 || s2BodyStart < 0 || key1Start < 0 || key2Start < 0) {
    problems.push(`${file}: section markers missing (s1=${s1BodyStart} s2=${s2BodyStart} k1=${key1Start} k2=${key2Start})`);
    continue;
  }

  const mcqBody = lines.slice(s1BodyStart + 1, s2BodyStart).join("\n");
  const mcqs = parseMcqBody(mcqBody);
  const keyHeading = lines[key1Start] ?? "";
  let keyRows: Map<number, KeyRow>;
  if (/compact/i.test(keyHeading)) {
    const segText = lines.slice(key1Start, key2Start).join("\n");
    const numbered = parseNumberedCompact(segText);
    keyRows = numbered.size >= 90 ? numbered : parseCompactRanges(segText);
  } else {
    keyRows = parseTableKey(lines, key1Start, key2Start);
  }
  if (mcqs.length !== 100) problems.push(`${file}: parsed ${mcqs.length} MCQs (expected 100)`);
  if (keyRows.size !== 100) problems.push(`${file}: answer key rows = ${keyRows.size} (expected 100)`);

  const mcqIds: string[] = [];
  for (const mcq of mcqs) {
    const key = keyRows.get(mcq.num);
    if (!key) { problems.push(`${file} Q${mcq.num}: no answer-key row`); continue; }
    const dedupeKey = normalize(mcq.stem);
    const existingId = existingByText.get(dedupeKey);
    if (existingId) { mcqIds.push(existingId); continue; }
    const answerIndex = key.answer.charCodeAt(0) - 65;
    const { newOptions, letterMap } = shuffleOptions(mcq.stem, mcq.options);
    const explanation = remapExplanationLetters(key.explanation, letterMap);
    if (DRY_RUN) {
      mcqIds.push(`dry-${mcq.num}`);
    } else {
      const row = await prisma.question.create({
        data: {
          question: mcq.stem,
          options: newOptions,
          correctAnswer: mcq.options[answerIndex],
          explanation: explanation || null,
          difficulty: key.difficulty,
          type: "MCQ",
          certificationId: cma.id,
          isPublished: true,
          createdBy: CREATED_BY,
        },
      });
      existingByText.set(dedupeKey, row.id);
      mcqIds.push(row.id);
      totalMcqCreated++;
    }
  }

  // Section 2: cases body + solutions key
  const s2Body = lines.slice(s2BodyStart + 1, key1Start).join("\n");
  const caseChunks = splitCases(s2Body);
  const solutionsTextFull = lines.slice(key2Start).join("\n");
  const formulaSheetIdx = solutionsTextFull.search(/\n\d+\.\s+(Essential|Formula)/i);
  const solutions = parseSolutions(formulaSheetIdx >= 0 ? solutionsTextFull.slice(0, formulaSheetIdx) : solutionsTextFull);
  const tbsIds: string[] = [];
  for (const cc of caseChunks) {
    const cbqRe = /CBQ\s*(\d+)\s*\./g;
    const firstCbq = [...cc.body.matchAll(cbqRe)][0];
    const narrative = (firstCbq ? cc.body.slice(0, firstCbq.index) : cc.body).trim();
    const tasks = parseCbqs(cc.body).map((t) => {
      const numMatch = /CBQ\s*(\d+)/.exec(t.prompt.slice(0, 40)) ;
      return t;
    });
    // parseCbqs loses numbers when prompts are re-collected; redo with numbers:
    const numbered: Array<{ num: number; prompt: string }> = [];
    const hits = [...cc.body.matchAll(/CBQ\s*(\d+)\s*\.\s*/g)];
    for (let i = 0; i < hits.length; i++) {
      const start = hits[i].index + hits[i][0].length;
      const end = i + 1 < hits.length ? hits[i + 1].index : cc.body.length;
      numbered.push({ num: Number(hits[i][1]), prompt: cc.body.slice(start, end).trim() });
    }
    const tbsTasks = numbered.map((t) => ({
      prompt: t.prompt,
      answer: solutions.get(t.num) ?? "",
    }));
    const missingSol = numbered.filter((t) => !solutions.get(t.num));
    if (missingSol.length) problems.push(`${file} ${cc.heading}: missing solutions for CBQ ${missingSol.map((t) => t.num).join(",")}`);
    const questionTitle = cc.heading;
    const dedupeKey = normalize(questionTitle + narrative.slice(0, 120));
    const existingId = existingByText.get(dedupeKey);
    if (existingId) { tbsIds.push(existingId); continue; }
    if (DRY_RUN) {
      tbsIds.push(`dry-tbs-${cc.heading}`);
    } else {
      const row = await prisma.question.create({
        data: {
          question: questionTitle,
          tbsScenario: narrative,
          tbsTasks,
          difficulty: "HARD",
          type: "TBS",
          certificationId: cma.id,
          isPublished: true,
          createdBy: CREATED_BY,
        },
      });
      existingByText.set(dedupeKey, row.id);
      tbsIds.push(row.id);
      totalTbsCreated++;
    }
    void tasks;
  }

  if (DRY_RUN) {
    console.log(`${file}: MCQs=${mcqs.length} keyRows=${keyRows.size} cases=${caseChunks.length} -> template would pool ${mcqIds.length} MCQ + ${tbsIds.length} TBS`);
    continue;
  }

  const existingTemplate = await prisma.examTemplate.findFirst({ where: { title: templateTitle }, select: { id: true } });
  if (existingTemplate) {
    console.log(`${file}: template exists, skipping create`);
    continue;
  }
  const poolIds = [...new Set([...mcqIds, ...tbsIds])];
  await prisma.examTemplate.create({
    data: {
      title: templateTitle,
      description:
        "Full final simulation (2026 Edition). Section 1: 100 multiple-choice questions (3 hours). Section 2: written case studies (1 hour). Answers and model solutions are revealed after submission.",
      examType: "MOCK",
      certificationId: cma.id,
      timeLimit: 240,
      questionCount: poolIds.length,
      passingScore: 70,
      isPublished: true,
      createdBy: CREATED_BY,
      poolQuestions: { create: poolIds.map((questionId) => ({ questionId })) },
    },
  });
  totalTemplates++;
  console.log(`${file}: template created pool=${poolIds.length} (${mcqIds.length} MCQ + ${tbsIds.length} TBS)`);
}

console.log(`\nMCQ created: ${totalMcqCreated} | TBS created: ${totalTbsCreated} | templates created: ${totalTemplates}`);
console.log(`problems: ${problems.length}`);
for (const prob of problems.slice(0, 25)) console.log(`  PROBLEM: ${prob}`);
if (DRY_RUN) console.log("[dry-run] nothing written");
await prisma.$disconnect();
