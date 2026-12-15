/**
 * Inserts authored CPA questions (scripts/generated/cpa-tbs-batch*.mts and
 * cpa-mcq-batch1.mts — authored with Muse Ember 1.1 Free in-session) into the
 * question bank after lib/generated-questions validation, then attaches generated
 * TBS cases to all of their section's MOKA templates.
 *
 * Dry run by default; --apply writes. Idempotent: stems/scenarios already in the
 * bank (by createdBy tag or normalized text) are skipped.
 *
 *   pnpm exec tsx scripts/insert-authored-cpa-questions.mts            # dry run
 *   pnpm exec tsx scripts/insert-authored-cpa-questions.mts --apply
 */
import { config } from "dotenv";
import {
  parseGeneratedMcq,
  parseGeneratedTbs,
  shuffleGeneratedOptions,
} from "../lib/generated-questions.ts";
import { TBS_BATCH_A } from "./generated/cpa-tbs-batch1.mts";
import { TBS_BATCH_B } from "./generated/cpa-tbs-batch2.mts";
import { TBS_BATCH_C } from "./generated/cpa-tbs-batch3.mts";
import { TBS_BATCH_D } from "./generated/cpa-tbs-batch4.mts";
import { TBS_BATCH_E } from "./generated/cpa-tbs-batch5.mts";
import { TBS_BATCH_F } from "./generated/cpa-tbs-batch6.mts";
import { MCQ_BATCH_1 } from "./generated/cpa-mcq-batch1.mts";
import { MCQ_BATCH_2 } from "./generated/cpa-mcq-batch2.mts";
import { MCQ_BATCH_3 } from "./generated/cpa-mcq-batch3.mts";

config({ path: ".env.production", override: true });

const APPLY = process.argv.includes("--apply");
const CREATED_BY_TBS = "gen:cpa-tbs";
const CREATED_BY_MCQ = "gen:cpa-mcq";

type Any = Record<string, any>;

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
}

const { prisma } = await import("../lib/prisma.ts");

const cpa = await prisma.certification.findUnique({ where: { slug: "cpa" }, select: { id: true } });
if (!cpa) throw new Error("CPA certification not found");

const books = await prisma.book.findMany({
  where: { certificationId: cpa.id },
  select: { id: true, slug: true, title: true },
});
const bookIdBySlug = new Map(books.map((b) => [(b.slug ?? b.title).toUpperCase(), b.id]));

const topics = await prisma.topic.findMany({
  where: { chapter: { book: { certificationId: cpa.id } } },
  select: { id: true, title: true, chapter: { select: { bookId: true } } },
});
const topicIdBySectionTitle = new Map<string, string>();
for (const t of topics) {
  const book = books.find((b) => b.id === t.chapter.bookId);
  const slug = (book?.slug ?? book?.title ?? "").toUpperCase();
  topicIdBySectionTitle.set(`${slug}::${t.title}`, t.id);
}

const existingStems = new Set<string>();
for (const q of await prisma.question.findMany({ select: { question: true } })) {
  existingStems.add(normalize(q.question));
}

const problems: string[] = [];
let tbsInserted = 0;
let mcqInserted = 0;
let skipped = 0;

async function insertTbs(item: Any): Promise<void> {
  const parsed = parseGeneratedTbs({ title: item.title, scenario: item.scenario, tasks: item.tasks });
  if (!parsed.ok) {
    problems.push(`TBS ${item.section}/${item.topicTitle}: ${parsed.issues.join("; ")}`);
    return;
  }
  const topicId = topicIdBySectionTitle.get(`${item.section}::${item.topicTitle}`);
  if (!topicId) {
    problems.push(`TBS ${item.section}/${item.topicTitle}: topic not found`);
    return;
  }
  const key = normalize(`${parsed.value.title} ${parsed.value.scenario.slice(0, 160)}`);
  if (existingStems.has(normalize(parsed.value.title)) || existingStems.has(key)) {
    skipped++;
    return;
  }
  if (APPLY) {
    await prisma.question.create({
      data: {
        question: parsed.value.title,
        tbsScenario: parsed.value.scenario,
        tbsTasks: parsed.value.tasks as never,
        difficulty: "HARD",
        type: "TBS",
        topicId,
        certificationId: cpa.id,
        isPublished: true,
        createdBy: CREATED_BY_TBS,
      },
    });
  }
  existingStems.add(normalize(parsed.value.title));
  tbsInserted++;
  console.log(`${APPLY ? "+" : "[dry]"} TBS ${item.section} :: ${item.topicTitle} :: ${parsed.value.title}`);
}

async function insertMcq(item: Any): Promise<void> {
  const parsed = parseGeneratedMcq({
    stem: item.stem,
    options: item.options,
    correctIndex: item.correctIndex,
    explanation: item.explanation,
    difficulty: item.difficulty,
    problemType: item.problemType,
  });
  if (!parsed.ok) {
    problems.push(`MCQ ${item.section}/${item.topicTitle}: ${parsed.issues.join("; ")}`);
    return;
  }
  const topicId = topicIdBySectionTitle.get(`${item.section}::${item.topicTitle}`);
  if (!topicId) {
    problems.push(`MCQ ${item.section}/${item.topicTitle}: topic not found`);
    return;
  }
  const key = normalize(parsed.value.stem);
  if (existingStems.has(key)) {
    skipped++;
    return;
  }
  const { newOptions } = shuffleGeneratedOptions(parsed.value.stem, parsed.value.options);
  if (APPLY) {
    await prisma.question.create({
      data: {
        question: parsed.value.stem,
        options: newOptions,
        correctAnswer: parsed.value.options[parsed.value.correctIndex],
        explanation: parsed.value.explanation,
        difficulty: parsed.value.difficulty,
        problemType: parsed.value.problemType,
        type: "MCQ",
        topicId,
        certificationId: cpa.id,
        isPublished: true,
        createdBy: CREATED_BY_MCQ,
      },
    });
  }
  existingStems.add(key);
  mcqInserted++;
  console.log(`${APPLY ? "+" : "[dry]"} MCQ ${item.section} :: ${item.topicTitle} :: ${parsed.value.stem.slice(0, 70)}…`);
}

for (const item of [...TBS_BATCH_A, ...TBS_BATCH_B, ...TBS_BATCH_C, ...TBS_BATCH_D, ...TBS_BATCH_E, ...TBS_BATCH_F]) await insertTbs(item);
for (const item of [...MCQ_BATCH_1, ...MCQ_BATCH_2, ...MCQ_BATCH_3]) await insertMcq(item);

console.log(`\n${APPLY ? "inserted" : "[dry-run] would insert"}: TBS=${tbsInserted} MCQ=${mcqInserted} skipped=${skipped} problems=${problems.length}`);
for (const p of problems) console.log("  PROBLEM:", p);

if (!APPLY) {
  console.log("[dry-run] nothing written");
  await prisma.$disconnect();
  process.exit(0);
}

// Attach every generated TBS case to all MOKA templates of its section.
let links = 0;
for (const book of books) {
  const slug = (book.slug ?? book.title).toUpperCase();
  const tbs = await prisma.question.findMany({
    where: { createdBy: CREATED_BY_TBS, topic: { chapter: { bookId: book.id } } },
    select: { id: true },
  });
  if (tbs.length === 0) continue;
  const templates = await prisma.examTemplate.findMany({
    where: { title: { startsWith: `MOKA CPA ${slug}` } },
    select: { id: true, poolQuestions: { select: { questionId: true } } },
  });
  for (const template of templates) {
    const have = new Set(template.poolQuestions.map((p) => p.questionId));
    const missing = tbs.map((t) => t.id).filter((id) => !have.has(id));
    if (missing.length === 0) continue;
    await prisma.examTemplateQuestion.createMany({
      data: missing.map((questionId) => ({ templateId: template.id, questionId })),
      skipDuplicates: true,
    });
    await prisma.examTemplate.update({
      where: { id: template.id },
      data: { questionCount: have.size + missing.length },
    });
    links += missing.length;
  }
  console.log(`${slug}: attached TBS links=${links} (cases=${tbs.length}, templates=${templates.length})`);
}
console.log(`DONE links=${links}`);
await prisma.$disconnect();
