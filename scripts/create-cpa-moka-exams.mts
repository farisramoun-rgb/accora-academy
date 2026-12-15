/**
 * Creates 30 CPA MOKA mock-exam templates per section (FAR, AUD, REG, TCP, ISC, BAR),
 * mirroring the CMA MOKA templates (scripts/import-moka-part1.mts): one published
 * ExamTemplate per mock whose pool is exactly the questions served.
 *
 * CPA guidelines applied:
 * - 100 MCQs per exam, blueprint-weighted across the section's chapters (allocation
 *   proportional to each chapter's share of the section question bank, every chapter
 *   represented), topics covered round-robin within each chapter.
 * - 4-hour time limit (real CPA section length), passing score 75 (CPA scaled pass).
 * - Deterministic per-mock sampling (seeded by section + mock number): the same mock
 *   always rebuilds the same pool; no question repeats within one mock.
 *
 * Idempotent: templates matched by title are skipped.
 *
 * Run:  pnpm exec tsx scripts/create-cpa-moka-exams.mts            # dry run
 *       pnpm exec tsx scripts/create-cpa-moka-exams.mts --apply    # write
 */
import { config } from "dotenv";

config({ path: ".env.production", override: true });

const APPLY = process.argv.includes("--apply");
const MOCKS_PER_SECTION = 30;
const QUESTIONS_PER_MOCK = 100;
const CREATED_BY = "import:cpa-moka";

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
function seededShuffle<T>(arr: T[], seedText: string): T[] {
  const rand = mulberry32(hashString(seedText));
  const copy = [...arr];
  for (let j = copy.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [copy[j], copy[k]] = [copy[k], copy[j]];
  }
  return copy;
}

/** Proportional allocation with largest-remainder rounding, min 1 per chapter. */
function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const alloc = raw.map((r) => Math.floor(r));
  let remainder = total - alloc.reduce((a, b) => a + b, 0);
  const byFraction = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; remainder > 0; k++, remainder--) alloc[byFraction[k % byFraction.length].i]++;
  // Guarantee every chapter with questions is represented.
  for (let i = 0; i < alloc.length; i++) {
    if (alloc[i] === 0 && weights[i] > 0) {
      const donor = alloc.indexOf(Math.max(...alloc));
      if (alloc[donor] > 1) {
        alloc[donor]--;
        alloc[i] = 1;
      }
    }
  }
  return alloc;
}

const { prisma } = await import("../lib/prisma.ts");

const cpa = await prisma.certification.findUnique({ where: { slug: "cpa" }, select: { id: true } });
if (!cpa) throw new Error("CPA certification not found");

const books = await prisma.book.findMany({
  where: { certificationId: cpa.id },
  select: { id: true, title: true, slug: true, order: true },
  orderBy: { order: "asc" },
});

const existingTitles = new Set(
  (await prisma.examTemplate.findMany({ where: { certificationId: cpa.id }, select: { title: true } })).map((t) => t.title),
);
console.log(`existing CPA templates: ${existingTitles.size}`);

let created = 0;
let skipped = 0;

for (const book of books) {
  const slug = (book.slug ?? book.title).toUpperCase();
  const questions = await prisma.question.findMany({
    where: {
      certificationId: cpa.id,
      isPublished: true,
      type: "MCQ",
      topic: { chapter: { bookId: book.id } },
    },
    select: { id: true, topicId: true },
  });
  if (questions.length < QUESTIONS_PER_MOCK) {
    console.log(`${slug}: only ${questions.length} MCQ(s) in bank — skipping`);
    continue;
  }

  const topics = await prisma.topic.findMany({
    where: { chapter: { bookId: book.id } },
    select: { id: true, order: true, chapter: { select: { id: true, order: true } } },
  });
  const chapterOfTopic = new Map(topics.map((t) => [t.id, t.chapter.order]));
  const chapters = [...new Set(topics.map((t) => t.chapter.order))].sort((a, b) => a - b);

  // Pool grouped chapter -> topic -> question ids.
  const byChapterTopic = new Map<number, Map<string, string[]>>();
  for (const q of questions) {
    if (!q.topicId) continue;
    const ch = chapterOfTopic.get(q.topicId);
    if (ch === undefined) continue;
    if (!byChapterTopic.has(ch)) byChapterTopic.set(ch, new Map());
    const topicsMap = byChapterTopic.get(ch)!;
    if (!topicsMap.has(q.topicId)) topicsMap.set(q.topicId, []);
    topicsMap.get(q.topicId)!.push(q.id);
  }
  const chapterWeights = chapters.map((ch) => {
    const topicsMap = byChapterTopic.get(ch);
    return topicsMap ? [...topicsMap.values()].reduce((a, ids) => a + ids.length, 0) : 0;
  });
  const allocation = allocate(QUESTIONS_PER_MOCK, chapterWeights);

  for (let mock = 1; mock <= MOCKS_PER_SECTION; mock++) {
    const title = `MOKA CPA ${slug} — Mock ${String(mock).padStart(2, "0")}`;
    if (existingTitles.has(title)) {
      skipped++;
      continue;
    }

    const pool: string[] = [];
    chapters.forEach((ch, ci) => {
      const want = allocation[ci];
      const topicsMap = byChapterTopic.get(ch);
      if (!want || !topicsMap) return;
      const topicIds = seededShuffle([...topicsMap.keys()], `${slug}-mock${mock}-ch${ch}-topics`);
      const shuffledByTopic = new Map(
        topicIds.map((tid) => [tid, seededShuffle(topicsMap.get(tid) ?? [], `${slug}-mock${mock}-${tid}`)]),
      );
      // Round-robin across topics until the chapter allocation is met.
      let picked = 0;
      let cursor = 0;
      while (picked < want) {
        let progressed = false;
        for (const tid of topicIds) {
          if (picked >= want) break;
          const bucket = shuffledByTopic.get(tid)!;
          if (cursor < bucket.length) {
            pool.push(bucket[cursor]);
            picked++;
            progressed = true;
          }
        }
        cursor++;
        if (!progressed) break;
      }
    });

    // Top up / trim defensively (chapter pools smaller than allocation, rounding).
    if (pool.length > QUESTIONS_PER_MOCK) pool.length = QUESTIONS_PER_MOCK;
    if (pool.length < QUESTIONS_PER_MOCK) {
      const used = new Set(pool);
      const rest = seededShuffle(
        questions.map((q) => q.id).filter((id) => !used.has(id)),
        `${slug}-mock${mock}-fill`,
      );
      pool.push(...rest.slice(0, QUESTIONS_PER_MOCK - pool.length));
    }

    if (mock === 1) {
      const allocStr = chapters.map((ch, ci) => `Ch${ch}:${allocation[ci]}`).join(" ");
      console.log(`${slug}: bank=${questions.length} chapters=${chapters.length} allocation(mock1)=${allocStr} pool=${pool.length}`);
    }

    if (!APPLY) {
      created++;
      continue;
    }

    await prisma.examTemplate.create({
      data: {
        title,
        description:
          `Full CPA ${slug} simulation (2026 Edition). 100 multiple-choice questions (4 hours), blueprint-weighted across all ${slug} areas. Answers and explanations are revealed after submission. Passing score 75.`,
        examType: "MOCK",
        certificationId: cpa.id,
        timeLimit: 240,
        questionCount: pool.length,
        passingScore: 75,
        isPublished: true,
        createdBy: CREATED_BY,
        poolQuestions: { create: pool.map((questionId) => ({ questionId })) },
      },
    });
    created++;
    console.log(`${title}: created pool=${pool.length}`);
  }
}

console.log(`\n${APPLY ? "created" : "[dry-run] would create"}: ${created} templates, skipped(existing): ${skipped}`);
if (!APPLY) console.log("[dry-run] no rows written");
await prisma.$disconnect();
