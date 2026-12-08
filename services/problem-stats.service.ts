import { prisma } from "@/lib/prisma";
import { getAccessibleTopicIds } from "@/services/entitlement.service";

export interface TopicAccuracy {
  topicId: string;
  title: string;
  category: string;
  accuracy: number;
  attempts: number;
}

export interface DifficultyAccuracy {
  difficulty: "EASY" | "MEDIUM" | "HARD";
  accuracy: number;
  count: number;
}

export interface ProblemStats {
  overallAccuracy: number;
  accuracyTrendVsLastMonth: number | null;
  problemsThisWeek: number;
  weeklyProblemGoal: number;
  accuracyThisWeek: number;
  byDifficulty: DifficultyAccuracy[];
  weakestTopics: TopicAccuracy[];
  strongestTopics: TopicAccuracy[];
  avgTimePerProblemSeconds: number | null;
  benchmarkSecondsPerProblem: number | null;
  mostMissedProblemType: { type: "CONCEPTUAL" | "CALCULATION"; missRate: number } | null;
  improvementRateWeekOverWeek: number | null;
  flaggedForReviewCount: number;
  longestCorrectStreak: number;
}

const MIN_ATTEMPTS_FOR_TOPIC_RANKING = 3;
const MIN_CLASSIFIED_ATTEMPTS_FOR_TYPE_STAT = 5;


function accuracyOf(attempts: { isCorrect: boolean }[]): number {
  return attempts.length > 0 ? Math.round((attempts.filter((a) => a.isCorrect).length / attempts.length) * 100) : 0;
}

/**
 * Deep-dive practice/problem-solving stats. Topic rankings require at least 3 attempts on a
 * topic to be listed (fewer than that is too noisy to call "weakest" or "strongest"). The
 * "most missed problem type" and "avg time per problem" metrics only report once there's real
 * classified/timed data — they show an honest "not enough data" state rather than a number
 * derived from too little evidence.
 */
export interface ProblemStatsAttempt {
  isCorrect: boolean;
  answeredAt: Date;
  timeSpentSeconds: number | null;
  question: {
    topicId: string | null;
    difficulty: string;
    problemType: "CONCEPTUAL" | "CALCULATION" | null;
    topic: { title: string; chapter: { title: string } } | null;
  };
}

export interface ProblemStatsInput {
  allAttempts: ProblemStatsAttempt[];
  profile: { weeklyProblemGoal: number } | null;
  flaggedCount: number;
  mockExams: { timeLimit: number | null; totalQuestions: number }[];
}

export async function getProblemStats(userId: string): Promise<ProblemStats | null> {
  const topicIds = await getAccessibleTopicIds(userId);
  if (topicIds.length === 0) return null;

  const [allAttempts, profile, flaggedCount, mockExams] = await Promise.all([
    prisma.questionAttempt.findMany({
      where: { userId, question: { topicId: { in: topicIds } } },
      select: {
        isCorrect: true,
        answeredAt: true,
        timeSpentSeconds: true,
        question: {
          select: {
            topicId: true,
            difficulty: true,
            problemType: true,
            topic: { select: { title: true, chapter: { select: { title: true } } } },
          },
        },
      },
      orderBy: { answeredAt: "asc" },
    }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.flaggedQuestion.count({ where: { userId } }),
    prisma.exam.findMany({
      where: { userId, examType: "MOCK", timeLimit: { not: null } },
      select: { timeLimit: true, totalQuestions: true },
    }),
  ]);

  return computeProblemStats({ allAttempts, profile, flaggedCount, mockExams });
}

/** Pure version for callers holding the shared datasets already (the /api/progress loader). */
export function computeProblemStats(input: ProblemStatsInput): ProblemStats | null {
  const { allAttempts, profile, flaggedCount, mockExams } = input;

  const now = new Date();
  const startOfWeek = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  startOfWeek.setUTCDate(startOfWeek.getUTCDate() - startOfWeek.getUTCDay());
  const startOfLastWeek = new Date(startOfWeek);
  startOfLastWeek.setUTCDate(startOfLastWeek.getUTCDate() - 7);

  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfLastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));

  const overallAccuracy = accuracyOf(allAttempts);

  const thisMonthAttempts = allAttempts.filter((a) => a.answeredAt >= startOfMonth);
  const lastMonthAttempts = allAttempts.filter((a) => a.answeredAt >= startOfLastMonth && a.answeredAt < startOfMonth);
  const accuracyTrendVsLastMonth =
    lastMonthAttempts.length > 0 ? accuracyOf(thisMonthAttempts) - accuracyOf(lastMonthAttempts) : null;

  const thisWeekAttempts = allAttempts.filter((a) => a.answeredAt >= startOfWeek);
  const lastWeekAttempts = allAttempts.filter((a) => a.answeredAt >= startOfLastWeek && a.answeredAt < startOfWeek);
  const improvementRateWeekOverWeek =
    lastWeekAttempts.length > 0 ? accuracyOf(thisWeekAttempts) - accuracyOf(lastWeekAttempts) : null;

  const byDifficultyMap = new Map<string, { isCorrect: boolean }[]>();
  for (const a of allAttempts) {
    const list = byDifficultyMap.get(a.question.difficulty) ?? [];
    list.push(a);
    byDifficultyMap.set(a.question.difficulty, list);
  }
  const byDifficulty: DifficultyAccuracy[] = (["EASY", "MEDIUM", "HARD"] as const).map((difficulty) => {
    const list = byDifficultyMap.get(difficulty) ?? [];
    return { difficulty, accuracy: accuracyOf(list), count: list.length };
  });

  const byTopicMap = new Map<string, { title: string; category: string; attempts: { isCorrect: boolean }[] }>();
  for (const a of allAttempts) {
    const topicId = a.question.topicId;
    if (!topicId) continue;
    const entry =
      byTopicMap.get(topicId) ??
      { title: a.question.topic?.title ?? "Untitled", category: a.question.topic?.chapter?.title ?? "General", attempts: [] };
    entry.attempts.push(a);
    byTopicMap.set(topicId, entry);
  }
  const topicAccuracies: TopicAccuracy[] = Array.from(byTopicMap.entries())
    .filter(([, v]) => v.attempts.length >= MIN_ATTEMPTS_FOR_TOPIC_RANKING)
    .map(([topicId, v]) => ({
      topicId,
      title: v.title,
      category: v.category,
      accuracy: accuracyOf(v.attempts),
      attempts: v.attempts.length,
    }));
  const sortedByAccuracy = [...topicAccuracies].sort((a, b) => a.accuracy - b.accuracy);
  const weakestTopics = sortedByAccuracy.slice(0, 5);
  const strongestTopics = sortedByAccuracy.slice(-5).reverse();

  const timedAttempts = allAttempts.filter((a) => a.timeSpentSeconds != null);
  const avgTimePerProblemSeconds =
    timedAttempts.length > 0
      ? Math.round(timedAttempts.reduce((sum, a) => sum + (a.timeSpentSeconds ?? 0), 0) / timedAttempts.length)
      : null;

  const benchmarkSecondsPerProblem =
    mockExams.length > 0
      ? Math.round(
          mockExams.reduce((sum, e) => sum + ((e.timeLimit ?? 0) * 60) / e.totalQuestions, 0) / mockExams.length
        )
      : null;

  const classifiedAttempts = allAttempts.filter((a) => a.question.problemType);
  let mostMissedProblemType: ProblemStats["mostMissedProblemType"] = null;
  if (classifiedAttempts.length >= MIN_CLASSIFIED_ATTEMPTS_FOR_TYPE_STAT) {
    const byType = new Map<string, { isCorrect: boolean }[]>();
    for (const a of classifiedAttempts) {
      const list = byType.get(a.question.problemType!) ?? [];
      list.push(a);
      byType.set(a.question.problemType!, list);
    }
    let worst: { type: "CONCEPTUAL" | "CALCULATION"; missRate: number } | null = null;
    for (const [type, list] of byType.entries()) {
      const missRate = Math.round((1 - list.filter((a) => a.isCorrect).length / list.length) * 100);
      if (!worst || missRate > worst.missRate) worst = { type: type as "CONCEPTUAL" | "CALCULATION", missRate };
    }
    mostMissedProblemType = worst;
  }

  let longestCorrectStreak = 0;
  let running = 0;
  for (const a of allAttempts) {
    if (a.isCorrect) {
      running += 1;
      longestCorrectStreak = Math.max(longestCorrectStreak, running);
    } else {
      running = 0;
    }
  }

  return {
    overallAccuracy,
    accuracyTrendVsLastMonth,
    problemsThisWeek: thisWeekAttempts.length,
    weeklyProblemGoal: profile?.weeklyProblemGoal ?? 150,
    accuracyThisWeek: accuracyOf(thisWeekAttempts),
    byDifficulty,
    weakestTopics,
    strongestTopics,
    avgTimePerProblemSeconds,
    benchmarkSecondsPerProblem,
    mostMissedProblemType,
    improvementRateWeekOverWeek,
    flaggedForReviewCount: flaggedCount,
    longestCorrectStreak,
  };
}
