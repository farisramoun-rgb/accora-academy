import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { captureServerEvent } from "@/lib/posthog-server";
import { sampleQuestions } from "@/services/question-bank.service";
import { checkAndAwardAchievements } from "@/services/progress.service";
import type { Exam, ExamResult } from "@/types/exam";
import type { TbsTask } from "@/types/question-bank";

/** Case-study questions snapshot with tbsTasks; they are ungraded free-text (answers revealed after finish). */
function isTbsQuestion(q: { tbsTasks?: unknown }): boolean {
  return Array.isArray(q.tbsTasks) && q.tbsTasks.length > 0;
}

export async function getExams(userId: string, filters?: {
  certificationId?: string;
  examType?: string;
}) {
  const where: Record<string, unknown> = { userId };

  if (filters?.certificationId) {
    where.certificationId = filters.certificationId;
  }
  if (filters?.examType) {
    where.examType = filters.examType;
  }

  return prisma.exam.findMany({
    where,
    include: {
      questions: true,
      attempts: {
        orderBy: { completedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getExamById(examId: string) {
  return prisma.exam.findUnique({
    where: { id: examId },
    include: {
      questions: {
        orderBy: { order: "asc" },
      },
      attempts: {
        orderBy: { completedAt: "desc" },
      },
    },
  });
}

export async function generateExam(data: {
  userId: string;
  certificationId: string;
  questionCount: number;
  timeLimit?: number;
  difficulty: string;
  topicIds?: string[];
  examType?: string;
  tutorMode?: boolean;
}) {
  const selected = await sampleQuestions(data.userId, {
    certificationId: data.certificationId,
    count: data.questionCount,
    topicIds: data.topicIds,
    difficulty: data.difficulty,
  });

  if (selected.length === 0) {
    throw new Error("No practice questions are available for this selection yet.");
  }

  const examType = data.examType ?? "PRACTICE";
  const titlePrefix = examType === "MOCK" ? "Mock Exam" : examType === "CUSTOM" ? "Custom Exam" : "Practice Test";

  try {
    const exam = await prisma.exam.create({
      data: {
        userId: data.userId,
        title: `${titlePrefix} - ${new Date().toLocaleDateString()}`,
        certificationId: data.certificationId,
        examType,
        totalQuestions: selected.length,
        passingScore: 70,
        timeLimit: data.timeLimit,
        tutorMode: !!data.tutorMode,
        questions: {
          create: selected.map((q, i) => ({
            question: q.question,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer ?? "",
            explanation: q.explanation,
            distractorRationale: q.distractorRationale ?? undefined,
            order: i + 1,
            topicId: q.topicId,
            sourceQuestionId: q.id,
          })),
        },
      },
      include: { questions: true },
    });

    return exam;
  } catch (error) {
    logger.error("Exam generation error", error as Error);
    throw new Error("Failed to generate exam");
  }
}

export async function submitExam(
  examId: string,
  userId: string,
  answers: Record<string, string>,
  timeTaken?: number,
  timeSpent?: Record<string, number>
): Promise<ExamResult> {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { questions: true },
  });

  if (!exam) throw new Error("Exam not found");

  // Atomically claims the completion — an UPDATE ... WHERE isCompleted = false is a single SQL
  // statement, so this can't race even if two submit requests (a browser back-and-resubmit, or
  // a fast double-click before the first request's response comes back) land concurrently. Only
  // whichever request actually flips the row proceeds to score and record an attempt.
  const claimed = await prisma.exam.updateMany({
    where: { id: examId, isCompleted: false },
    data: { isCompleted: true },
  });
  if (claimed.count === 0) {
    throw new Error("This exam has already been submitted.");
  }

  let correctCount = 0;
  const questionResults = exam.questions.map((q) => {
    const userAnswer = answers[q.id] || "";
    const tbs = isTbsQuestion(q);
    const isCorrect = !tbs && userAnswer === q.correctAnswer;
    if (isCorrect) correctCount++;

    return {
      questionId: q.id,
      sourceQuestionId: q.sourceQuestionId,
      question: q.question,
      options: q.options as unknown as string[],
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation || undefined,
      distractorRationale: q.distractorRationale as unknown as string[] | null,
      tbsScenario: q.tbsScenario ?? null,
      tbsTasks: (q.tbsTasks as unknown as TbsTask[] | null) ?? null,
    };
  });

  const scoredTotal = exam.questions.filter((q) => !isTbsQuestion(q)).length;
  const score = scoredTotal > 0 ? (correctCount / scoredTotal) * 100 : 0;
  const passed = score >= exam.passingScore;

  const attempt = await prisma.examAttempt.create({
    data: {
      examId,
      userId,
      answers,
      score,
      passed,
      timeTaken,
    },
  });

  const bankBacked = exam.questions.filter((q) => q.sourceQuestionId && !isTbsQuestion(q));
  if (bankBacked.length > 0) {
    await prisma.questionAttempt.createMany({
      data: bankBacked.map((q) => ({
        userId,
        questionId: q.sourceQuestionId!,
        examId,
        userAnswer: answers[q.id] || "",
        isCorrect: (answers[q.id] || "") === q.correctAnswer,
        timeSpentSeconds: timeSpent?.[q.id],
      })),
    });
  }

  await checkAndAwardAchievements(userId);

  await captureServerEvent(userId, "exam submitted", {
    exam_id: examId,
    exam_title: exam.title,
    exam_type: exam.examType,
    template_id: exam.templateId ?? null,
    certification_id: exam.certificationId ?? null,
    score: Math.round(score),
    passed,
    passing_score: exam.passingScore,
    total_questions: scoredTotal,
  });

  return {
    attemptId: attempt.id,
    examTitle: exam.title,
    score,
    passed,
    passingScore: exam.passingScore,
    totalQuestions: scoredTotal,
    correctAnswers: correctCount,
    timeTaken,
    questions: questionResults,
  };
}

export async function getExamResults(userId: string) {
  return prisma.examAttempt.findMany({
    where: { userId },
    include: { exam: true },
    orderBy: { completedAt: "desc" },
  });
}

export async function getAttemptDetail(attemptId: string, userId: string): Promise<ExamResult | null> {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId },
    include: { exam: { include: { questions: { orderBy: { order: "asc" } } } } },
  });

  if (!attempt) return null;

  const timingRows = await prisma.questionAttempt.findMany({
    where: { userId, examId: attempt.examId, timeSpentSeconds: { not: null } },
    select: { questionId: true, timeSpentSeconds: true },
  });
  const timeByQuestionId = new Map(timingRows.map((r) => [r.questionId, r.timeSpentSeconds]));

  const expectedSecondsPerQuestion = attempt.exam.timeLimit
    ? Math.round((attempt.exam.timeLimit * 60) / attempt.exam.totalQuestions)
    : null;

  const answers = attempt.answers as Record<string, string>;
  const questionResults = attempt.exam.questions.map((q) => {
    const userAnswer = answers[q.id] || "";
    return {
      questionId: q.id,
      sourceQuestionId: q.sourceQuestionId,
      question: q.question,
      options: q.options as unknown as string[],
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect: !isTbsQuestion(q) && userAnswer === q.correctAnswer,
      explanation: q.explanation || undefined,
      distractorRationale: q.distractorRationale as unknown as string[] | null,
      tbsScenario: q.tbsScenario ?? null,
      tbsTasks: (q.tbsTasks as unknown as TbsTask[] | null) ?? null,
      timeSpentSeconds: q.sourceQuestionId ? (timeByQuestionId.get(q.sourceQuestionId) ?? null) : null,
    };
  });

  return {
    attemptId: attempt.id,
    examTitle: attempt.exam.title,
    certificationId: attempt.exam.certificationId,
    score: attempt.score,
    passed: attempt.passed,
    passingScore: attempt.exam.passingScore,
    totalQuestions: attempt.exam.questions.filter((q) => !isTbsQuestion(q)).length,
    correctAnswers: questionResults.filter((q) => q.isCorrect).length,
    timeTaken: attempt.timeTaken ?? undefined,
    expectedSecondsPerQuestion,
    questions: questionResults,
  };
}

export interface TopicBreakdownRow {
  topicId: string | null;
  topicTitle: string;
  correct: number;
  total: number;
}

export async function getTopicBreakdown(attemptId: string, userId: string): Promise<TopicBreakdownRow[] | null> {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      exam: {
        include: {
          questions: {
            include: { topic: { select: { id: true, title: true } } },
          },
        },
      },
    },
  });

  if (!attempt) return null;

  const answers = attempt.answers as Record<string, string>;
  const byTopic = new Map<string, TopicBreakdownRow>();

  for (const q of attempt.exam.questions) {
    if (isTbsQuestion(q)) continue; // case studies are ungraded; keep them out of topic stats
    const key = q.topicId ?? "untagged";
    const title = q.topic?.title ?? "Untagged";
    const row = byTopic.get(key) ?? { topicId: q.topicId, topicTitle: title, correct: 0, total: 0 };
    row.total += 1;
    if ((answers[q.id] || "") === q.correctAnswer) row.correct += 1;
    byTopic.set(key, row);
  }

  return Array.from(byTopic.values()).sort((a, b) => a.correct / a.total - b.correct / b.total);
}

export interface PassProbabilityEstimate {
  probability: number;
  attemptsConsidered: number;
  recentAverageScore: number;
  weakTopicCount: number;
}

const DEFAULT_PASSING_SCORE = 70;

/** A transparent heuristic, not a statistical model: recent average score relative to the
 *  passing threshold sets a baseline probability, nudged down for topics the student is
 *  still weak on (per StudyProgress). Explainable over accurate — this is a study aid, not
 *  a guarantee. */
export async function estimatePassProbability(
  userId: string,
  certificationId: string
): Promise<PassProbabilityEstimate | null> {
  const recentAttempts = await prisma.examAttempt.findMany({
    where: { userId, exam: { certificationId } },
    orderBy: { completedAt: "desc" },
    take: 5,
    select: { score: true },
  });

  if (recentAttempts.length === 0) return null;

  const recentAverageScore = recentAttempts.reduce((sum, a) => sum + a.score, 0) / recentAttempts.length;

  const weakTopicCount = await prisma.studyProgress.count({
    where: {
      userId,
      score: { lt: 70 },
      topic: { chapter: { certificationId } },
    },
  });

  const base = 50 + (recentAverageScore - DEFAULT_PASSING_SCORE) * 1.5;
  const adjusted = base - weakTopicCount * 3;
  const probability = Math.round(Math.min(95, Math.max(5, adjusted)));

  return {
    probability,
    attemptsConsidered: recentAttempts.length,
    recentAverageScore: Math.round(recentAverageScore),
    weakTopicCount,
  };
}

export async function getExamSummary(userId: string) {
  const [attempts, examTypeCounts] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId },
      include: { exam: { select: { examType: true, title: true } } },
      orderBy: { completedAt: "desc" },
    }),
    prisma.exam.groupBy({
      by: ["examType"],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const typeCounts: Record<string, number> = { MOCK: 0, PRACTICE: 0, CUSTOM: 0 };
  for (const row of examTypeCounts) {
    typeCounts[row.examType] = row._count._all;
  }

  const examsTaken = attempts.length;
  const totalTimeMinutes = Math.round(
    attempts.reduce((sum, a) => sum + (a.timeTaken ?? 0), 0) / 60
  );
  const avgScore = examsTaken > 0 ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / examsTaken) : 0;
  const highestScore = examsTaken > 0 ? Math.round(Math.max(...attempts.map((a) => a.score))) : 0;

  const recent5 = attempts.slice(0, 5);
  const previous5 = attempts.slice(5, 10);
  const recentAvg = recent5.length > 0 ? recent5.reduce((s, a) => s + a.score, 0) / recent5.length : null;
  const previousAvg = previous5.length > 0 ? previous5.reduce((s, a) => s + a.score, 0) / previous5.length : null;
  const trend = recentAvg !== null && previousAvg !== null ? Math.round(recentAvg - previousAvg) : null;

  return {
    examsTaken,
    totalTimeMinutes,
    avgScore,
    highestScore,
    trend,
    typeCounts,
    recentAttempts: attempts.slice(0, 10),
  };
}
