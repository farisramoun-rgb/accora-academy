import { prisma } from "@/lib/prisma";

const PASSING_SCORE = 75;
const RAN_OUT_OF_TIME_THRESHOLD = 0.95;
const MIN_ATTEMPTS_FOR_TOPIC_AREA = 3;

export type MockResult = "pass" | "close" | "fail";

export interface MockExamRow {
  examId: string;
  attemptId: string;
  title: string;
  date: string;
  score: number;
  result: MockResult;
  timeTakenSeconds: number | null;
  timeLimitSeconds: number | null;
  isLatest: boolean;
}

export interface TopicAreaLoss {
  topicId: string;
  title: string;
  accuracy: number;
}

export interface MockExamHistory {
  exams: MockExamRow[];
  passingScore: number;
  scoreTrendDeltaPoints: number | null;
  currentStatus: MockResult | null;
  passProbabilityFromLatestMock: number | null;
  timeManagement: {
    ranOutOfTimeCount: number;
    avgTimeUsedPercent: number | null;
  };
  weakestTopicAreas: TopicAreaLoss[];
}

function resultBand(score: number): MockResult {
  if (score >= PASSING_SCORE) return "pass";
  if (score >= PASSING_SCORE - 10) return "close";
  return "fail";
}

/**
 * Mock exam history — the student's own record of every completed mock exam, independent of
 * their current plan (history doesn't disappear if they downgrade). "Pass probability" here is
 * a simple, transparent heuristic keyed off just the latest mock score (not a rolling average
 * like the Exam Readiness section's estimate) — deliberately more recency-focused, same
 * formula shape, clamped 5-95% and never presented as a guarantee.
 */
export interface MockHistoryAttempt {
  id: string;
  examId: string;
  completedAt: Date;
  score: number;
  timeTaken: number | null;
  exam: { id: string; title: string; timeLimit: number | null; totalQuestions: number };
}

export interface MockHistoryInput {
  attempts: MockHistoryAttempt[];
  mockQuestionAttempts: {
    isCorrect: boolean;
    question: { topicId: string | null; topic: { title: string } | null };
  }[];
}

export async function getMockExamHistory(userId: string): Promise<MockExamHistory> {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId, exam: { examType: "MOCK" } },
    include: { exam: { select: { id: true, title: true, timeLimit: true, totalQuestions: true } } },
    orderBy: { completedAt: "asc" },
  });

  const mockQuestionAttempts = await prisma.questionAttempt.findMany({
    where: { userId, exam: { examType: "MOCK" } },
    select: { isCorrect: true, question: { select: { topicId: true, topic: { select: { title: true } } } } },
  });

  return computeMockExamHistory({ attempts, mockQuestionAttempts });
}

/** Pure version for callers holding the shared datasets already (the /api/progress loader). */
export function computeMockExamHistory(input: MockHistoryInput): MockExamHistory {
  const { attempts, mockQuestionAttempts } = input;

  const exams: MockExamRow[] = attempts.map((a, i) => ({
    examId: a.examId,
    attemptId: a.id,
    title: a.exam.title,
    date: a.completedAt.toISOString(),
    score: Math.round(a.score),
    result: resultBand(a.score),
    timeTakenSeconds: a.timeTaken ?? null,
    timeLimitSeconds: a.exam.timeLimit ? a.exam.timeLimit * 60 : null,
    isLatest: i === attempts.length - 1,
  }));

  const scoreTrendDeltaPoints = exams.length >= 2 ? exams[exams.length - 1].score - exams[0].score : null;
  const currentStatus = exams.length > 0 ? exams[exams.length - 1].result : null;

  const latestScore = exams.length > 0 ? exams[exams.length - 1].score : null;
  const passProbabilityFromLatestMock =
    latestScore !== null ? Math.round(Math.min(95, Math.max(5, 50 + (latestScore - PASSING_SCORE) * 1.5))) : null;

  const timedAttempts = attempts.filter((a) => a.timeTaken != null && a.exam.timeLimit != null);
  const ranOutOfTimeCount = timedAttempts.filter(
    (a) => a.timeTaken! >= a.exam.timeLimit! * 60 * RAN_OUT_OF_TIME_THRESHOLD
  ).length;
  const avgTimeUsedPercent =
    timedAttempts.length > 0
      ? Math.round(
          timedAttempts.reduce((sum, a) => sum + (a.timeTaken! / (a.exam.timeLimit! * 60)) * 100, 0) /
            timedAttempts.length
        )
      : null;

  const byTopic = new Map<string, { title: string; correct: number; total: number }>();
  for (const qa of mockQuestionAttempts) {
    const topicId = qa.question.topicId;
    if (!topicId) continue;
    const entry = byTopic.get(topicId) ?? { title: qa.question.topic?.title ?? "Untitled", correct: 0, total: 0 };
    entry.total += 1;
    if (qa.isCorrect) entry.correct += 1;
    byTopic.set(topicId, entry);
  }
  const weakestTopicAreas: TopicAreaLoss[] = Array.from(byTopic.entries())
    .filter(([, v]) => v.total >= MIN_ATTEMPTS_FOR_TOPIC_AREA)
    .map(([topicId, v]) => ({ topicId, title: v.title, accuracy: Math.round((v.correct / v.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  return {
    exams,
    passingScore: PASSING_SCORE,
    scoreTrendDeltaPoints,
    currentStatus,
    passProbabilityFromLatestMock,
    timeManagement: { ranOutOfTimeCount, avgTimeUsedPercent },
    weakestTopicAreas,
  };
}
