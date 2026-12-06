import { prisma } from "@/lib/prisma";
import {
  canAccessCertification,
  canRetakeMockTemplate,
  canStartNewMockExam,
  getEntitledCertificationIds,
  getUserEntitlement,
} from "@/services/entitlement.service";
import { getAccessibleQuestionIds } from "@/services/question-bank.service";
import type { SectionWeightEntry } from "@/types/exam-template";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Average score of the student's last 5 completed exam attempts for a certification.
 *  Returns null when there's no history yet (too early to adapt off of). */
async function getRecentAccuracy(userId: string, certificationId: string): Promise<number | null> {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId, exam: { certificationId } },
    orderBy: { completedAt: "desc" },
    take: 5,
    select: { score: true },
  });
  if (attempts.length === 0) return null;
  return attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length;
}

/** Skews question selection toward harder or easier questions based on recent accuracy —
 *  a transparent, explainable heuristic (not live within-exam adaptivity): strong recent
 *  performance pulls more HARD questions into the mix, weak performance pulls more EASY ones. */
function selectAdaptive<T extends { id: string; difficulty: string }>(
  pool: T[],
  count: number,
  recentAccuracy: number | null
): T[] {
  const ratios =
    recentAccuracy === null || recentAccuracy < 50
      ? { EASY: 0.5, MEDIUM: 0.3, HARD: 0.2 }
      : recentAccuracy < 80
        ? { EASY: 0.3, MEDIUM: 0.4, HARD: 0.3 }
        : { EASY: 0.2, MEDIUM: 0.3, HARD: 0.5 };

  const byDifficulty: Record<string, T[]> = { EASY: [], MEDIUM: [], HARD: [] };
  for (const q of pool) {
    (byDifficulty[q.difficulty] ?? (byDifficulty[q.difficulty] = [])).push(q);
  }

  const usedIds = new Set<string>();
  const selected: T[] = [];
  for (const [difficulty, ratio] of Object.entries(ratios)) {
    const bucket = shuffle(byDifficulty[difficulty] ?? []);
    const take = bucket.slice(0, Math.round(count * ratio));
    take.forEach((q) => usedIds.add(q.id));
    selected.push(...take);
  }

  if (selected.length < count) {
    const remaining = shuffle(pool.filter((q) => !usedIds.has(q.id)));
    selected.push(...remaining.slice(0, count - selected.length));
  }

  return selected.slice(0, count);
}

export async function listTemplates(filters?: { certificationId?: string }) {
  const templates = await prisma.examTemplate.findMany({
    where: filters?.certificationId ? { certificationId: filters.certificationId } : undefined,
    include: {
      certification: { select: { id: true, name: true } },
      poolQuestions: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return templates.map((t) => ({
    ...t,
    poolSize: t.poolQuestions.length,
    poolQuestions: undefined,
  }));
}

export async function getTemplate(id: string) {
  return prisma.examTemplate.findUnique({
    where: { id },
    include: {
      certification: { select: { id: true, name: true } },
      poolQuestions: {
        include: {
          question: {
            select: { id: true, question: true, type: true, difficulty: true, topic: { select: { id: true, title: true } } },
          },
        },
      },
    },
  });
}

export async function listAvailableTemplates(userId: string, certificationId?: string) {
  const now = new Date();
  const entitledCertIds = await getEntitledCertificationIds(userId);
  const templates = await prisma.examTemplate.findMany({
    where: {
      isPublished: true,
      OR: [{ releaseAt: null }, { releaseAt: { lte: now } }],
      AND: [
        certificationId ? { certificationId } : {},
        entitledCertIds === "ALL"
          ? {}
          : { OR: [{ certificationId: null }, { certificationId: { in: entitledCertIds } }] },
      ],
    },
    include: {
      certification: { select: { id: true, name: true } },
      poolQuestions: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const attempts = await prisma.exam.findMany({
    where: { userId, templateId: { not: null } },
    select: { templateId: true },
  });
  const attemptedTemplateIds = new Set(attempts.map((a) => a.templateId));

  return templates.map((t) => ({
    ...t,
    poolSize: t.poolQuestions.length,
    poolQuestions: undefined,
    alreadyTaken: attemptedTemplateIds.has(t.id),
  }));
}

export async function createTemplate(data: {
  title: string;
  description?: string;
  examType: string;
  certificationId?: string;
  timeLimit?: number;
  questionCount: number;
  passingScore?: number;
  sectionWeighting?: SectionWeightEntry[];
  releaseAt?: string | null;
  isPublished?: boolean;
  createdBy?: string;
}) {
  return prisma.examTemplate.create({
    data: {
      title: data.title,
      description: data.description || null,
      examType: data.examType,
      certificationId: data.certificationId || null,
      timeLimit: data.timeLimit,
      questionCount: data.questionCount,
      passingScore: data.passingScore ?? 70,
      sectionWeighting: data.sectionWeighting ? (data.sectionWeighting as object) : undefined,
      releaseAt: data.releaseAt ? new Date(data.releaseAt) : null,
      isPublished: !!data.isPublished,
      createdBy: data.createdBy,
    },
  });
}

export async function updateTemplate(
  id: string,
  data: Partial<{
    title: string;
    description: string | null;
    examType: string;
    certificationId: string | null;
    timeLimit: number | null;
    questionCount: number;
    passingScore: number;
    sectionWeighting: SectionWeightEntry[] | null;
    releaseAt: string | null;
    isPublished: boolean;
  }>
) {
  const { sectionWeighting, releaseAt, ...rest } = data;
  return prisma.examTemplate.update({
    where: { id },
    data: {
      ...rest,
      ...(sectionWeighting !== undefined ? { sectionWeighting: (sectionWeighting as object) ?? undefined } : {}),
      ...(releaseAt !== undefined ? { releaseAt: releaseAt ? new Date(releaseAt) : null } : {}),
    },
  });
}

export async function setTemplatePool(templateId: string, questionIds: string[]) {
  await prisma.$transaction([
    prisma.examTemplateQuestion.deleteMany({ where: { templateId } }),
    prisma.examTemplateQuestion.createMany({
      data: questionIds.map((questionId) => ({ templateId, questionId })),
    }),
  ]);
}

export async function deleteTemplate(id: string) {
  await prisma.examTemplate.delete({ where: { id } });
}

/**
 * Instantiates a real, per-user Exam (with snapshotted ExamQuestion rows) from a template's
 * question pool, applying section weighting if configured. Reuses the existing exam-taking
 * and scoring pipeline unchanged.
 */
export async function startTemplate(templateId: string, userId: string) {
  const template = await prisma.examTemplate.findUnique({
    where: { id: templateId },
    include: { poolQuestions: { include: { question: true } } },
  });

  if (!template) throw new Error("Exam template not found");
  if (!template.isPublished) throw new Error("This exam is not published yet");
  if (template.releaseAt && template.releaseAt > new Date()) {
    throw new Error("This exam is not available yet");
  }
  if (template.certificationId) {
    const hasAccess = await canAccessCertification(userId, template.certificationId);
    if (!hasAccess) {
      throw new Error("Your plan doesn't include this certification. Upgrade or choose it in Settings > Billing.");
    }
  }

  if (template.examType === "MOCK") {
    // Only isCompleted attempts count — an abandoned attempt shouldn't cost the user their slot.
    const hasCompletedThisTemplate =
      (await prisma.exam.count({ where: { userId, templateId, examType: "MOCK", isCompleted: true } })) > 0;

    // A prior completed attempt on THIS template is a retake (checked per-template); starting
    // it for the first time draws from the plan's overall distinct-mock-exam allowance instead
    // — otherwise a user could bypass that allowance entirely by starting a different template's
    // ID directly rather than the one(s) their plan actually surfaces.
    const gate = hasCompletedThisTemplate
      ? await canRetakeMockTemplate(userId, templateId)
      : await canStartNewMockExam(userId);
    if (!gate.allowed) {
      throw new Error(gate.reason);
    }
  }

  const entitlement = await getUserEntitlement(userId);

  let pool = template.poolQuestions.map((pq) => pq.question).filter((q) => q.isPublished);
  if (pool.length === 0) throw new Error("This exam has no published questions assigned yet");

  // Practice templates obey the plan's question pool (book scope + pool cap) exactly like
  // generated practice does — otherwise a Free user could pull a full topic's ~104 questions
  // through a template despite a 30-question pool allowance. Mocks are gated separately by
  // the distinct-mock allowance above and always serve their full pool.
  if (template.examType === "PRACTICE" && entitlement.plan !== "UNLIMITED" && template.certificationId) {
    const accessible = new Set(await getAccessibleQuestionIds(userId, template.certificationId));
    pool = pool.filter((q) => q.type !== "MCQ" || accessible.has(q.id));
    if (pool.length === 0) {
      throw new Error("Your plan doesn't include practice questions for this topic yet. Upgrade for full access.");
    }
  }

  let selected: typeof pool = [];
  const weighting = (template.sectionWeighting as unknown as SectionWeightEntry[] | null) ?? null;

  if (weighting && weighting.length > 0) {
    const usedIds = new Set<string>();
    for (const entry of weighting) {
      const candidates = shuffle(pool.filter((q) => q.topicId === entry.topicId && !usedIds.has(q.id)));
      const picked = candidates.slice(0, entry.count);
      picked.forEach((q) => usedIds.add(q.id));
      selected.push(...picked);
    }
    if (selected.length < template.questionCount) {
      const remaining = shuffle(pool.filter((q) => !usedIds.has(q.id)));
      const fill = remaining.slice(0, template.questionCount - selected.length);
      selected.push(...fill);
    }
  } else if (template.examType === "MOCK" && entitlement.adaptiveDifficulty && template.certificationId) {
    const recentAccuracy = await getRecentAccuracy(userId, template.certificationId);
    selected = selectAdaptive(pool, template.questionCount, recentAccuracy);
  } else {
    selected = shuffle(pool).slice(0, template.questionCount);
  }

  // Case-study (TBS) questions always come after the MCQs so the exam reads as
  // Section 1 (multiple choice) then Section 2 (cases); pure-MCQ templates shuffle as before.
  const hasTbs = (q: (typeof selected)[number]) => Array.isArray(q.tbsTasks) && (q.tbsTasks as unknown[]).length > 0;
  selected = selected.some(hasTbs)
    ? [...shuffle(selected.filter((q) => !hasTbs(q))), ...shuffle(selected.filter(hasTbs))]
    : shuffle(selected);

  if (selected.length === 0) {
    throw new Error("Could not assemble questions for this exam");
  }

  const exam = await prisma.exam.create({
    data: {
      userId,
      title: template.title,
      certificationId: template.certificationId,
      examType: template.examType,
      templateId: template.id,
      totalQuestions: selected.length,
      passingScore: template.passingScore,
      timeLimit: template.timeLimit,
      questions: {
        create: selected.map((q, i) => ({
          question: q.question,
          options: q.options ?? [],
          correctAnswer: q.correctAnswer ?? "",
          explanation: q.explanation,
          distractorRationale: q.distractorRationale ?? undefined,
          tbsScenario: q.tbsScenario ?? undefined,
          tbsTasks: q.tbsTasks ?? undefined,
          order: i + 1,
          topicId: q.topicId,
          sourceQuestionId: q.id,
        })),
      },
    },
    include: { questions: true },
  });

  return exam;
}
