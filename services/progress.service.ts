import { prisma } from "@/lib/prisma";
import { getAccessibleTopicIds } from "@/services/entitlement.service";
import { getTopicMasteryHeatmap } from "@/services/topic-mastery.service";
import type { UserStats, RecentActivity, Achievement } from "@/types/user";
import type { AchievementType } from "@prisma/client";

export interface UserStatsInput {
  accessibleTopicIds: string[];
  studyProgress: { topicId: string; status: string; timeSpent: number }[];
  examAttempts: { score: number }[];
  flashcards: { reviewCount: number }[];
  user: { streak: number | null; longestStreak: number | null } | null;
}

/** Pure computation, separated from the queries so callers that already loaded these rows (the
 *  dashboard route loads them once for both stats and week activity) can reuse them instead of
 *  re-querying. */
export function computeUserStats(input: UserStatsInput): UserStats {
  const { accessibleTopicIds, studyProgress, examAttempts, flashcards, user } = input;

  // Lifetime total — hours invested don't disappear on a plan downgrade, so this stays unscoped.
  const totalTime = studyProgress.reduce((acc, p) => acc + p.timeSpent, 0);

  // Scoped to the same accessible-topic set as totalTopics below, so the "X / Y" ratio can
  // never show more completed than the student currently has access to.
  const accessibleTopicIdSet = new Set(accessibleTopicIds);
  const topicsCompleted = studyProgress.filter(
    (p) => (p.status === "COMPLETED" || p.status === "MASTERED") && accessibleTopicIdSet.has(p.topicId)
  ).length;
  const totalTopics = accessibleTopicIds.length;

  const averageScore =
    examAttempts.length > 0
      ? examAttempts.reduce((acc, a) => acc + a.score, 0) / examAttempts.length
      : 0;

  return {
    totalStudyTime: Math.round(totalTime / 60),
    topicsCompleted,
    totalTopics,
    examsTaken: examAttempts.length,
    averageScore: Math.round(averageScore),
    currentStreak: user?.streak || 0,
    longestStreak: user?.longestStreak || 0,
    flashcardsReviewed: flashcards.reduce((acc, f) => acc + f.reviewCount, 0),
  };
}

export async function getUserStats(userId: string): Promise<UserStats> {
  const [accessibleTopicIds, studyProgress, examAttempts, flashcards, user] = await Promise.all([
    getAccessibleTopicIds(userId),
    prisma.studyProgress.findMany({
      where: { userId },
    }),
    prisma.examAttempt.findMany({
      where: { userId },
    }),
    prisma.flashcard.findMany({
      where: { userId },
    }),
    prisma.user.findUnique({
      where: { id: userId },
    }),
  ]);

  return computeUserStats({ accessibleTopicIds, studyProgress, examAttempts, flashcards, user });
}

export interface ReadinessMetrics {
  readinessScore: number;
  readinessBand: "red" | "orange" | "green";
  problemsAttempted: { total: number; thisWeek: number };
  accuracy: number;
  studyTimeThisMonthMinutes: number;
  examCountdown: { certName: string | null; daysLeft: number } | null;
  dailyGoal: { doneMinutes: number; goalMinutes: number; percent: number };
}

function scoreBand(score: number): "red" | "orange" | "green" {
  if (score < 50) return "red";
  if (score < 70) return "orange";
  return "green";
}

/** Hero dashboard metrics beyond what getUserStats already covers. Readiness Score is a
 *  transparent heuristic — not a real predictive model — blending topic coverage (40%),
 *  practice accuracy (40%), and study consistency via streak (20%), so it's explainable
 *  rather than a black box. */
export interface ReadinessInput {
  accessibleTopicIds: string[];
  studyProgress: { topicId: string; status: string; timeSpent: number; lastStudied: Date | null }[];
  questionAttempts: { isCorrect: boolean; answeredAt: Date }[];
  streak: number;
  profile: { dailyGoal: number; targetExamDate: Date | null } | null;
  lastActivityCertName: string | null;
}

export async function getReadinessMetrics(userId: string): Promise<ReadinessMetrics> {
  const [accessibleTopicIds, studyProgress, questionAttempts, user, profile, lastActivity] =
    await Promise.all([
      getAccessibleTopicIds(userId),
      prisma.studyProgress.findMany({
        where: { userId },
        select: { topicId: true, status: true, timeSpent: true, lastStudied: true },
      }),
      prisma.questionAttempt.findMany({
        where: { userId },
        select: { isCorrect: true, answeredAt: true },
      }),
      prisma.user.findUnique({ where: { id: userId }, select: { streak: true } }),
      prisma.profile.findUnique({
        where: { userId },
        select: { dailyGoal: true, targetExamDate: true },
      }),
      prisma.studyProgress.findFirst({
        where: { userId },
        orderBy: { lastStudied: "desc" },
        select: {
          topic: { select: { chapter: { select: { certification: { select: { name: true } } } } } },
        },
      }),
    ]);

  return computeReadinessMetrics({
    accessibleTopicIds,
    studyProgress,
    questionAttempts,
    streak: user?.streak ?? 0,
    profile,
    lastActivityCertName: lastActivity?.topic.chapter.certification.name ?? null,
  });
}

/** Pure version for callers holding the shared datasets already (the /api/progress loader).
 *  All counts below are derivations over the supplied rows — arithmetically identical to the
 *  previous per-metric count queries. */
export function computeReadinessMetrics(input: ReadinessInput): ReadinessMetrics {
  const startOfWeek = new Date();
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const { accessibleTopicIds, studyProgress } = input;
  const totalAttempts = input.questionAttempts.length;
  const weekAttempts = input.questionAttempts.filter((a) => a.answeredAt >= startOfWeek).length;
  const correctAttempts = input.questionAttempts.filter((a) => a.isCorrect).length;
  const monthProgress = studyProgress.filter((p) => p.lastStudied && p.lastStudied >= startOfMonth);
  const todayProgress = studyProgress.filter((p) => p.lastStudied && p.lastStudied >= startOfToday);
  const user = { streak: input.streak };
  const profile = input.profile;
  const lastActivity =
    input.lastActivityCertName !== null
      ? { topic: { chapter: { certification: { name: input.lastActivityCertName } } } }
      : null;

  const totalTopics = accessibleTopicIds.length;
  const accessibleSet = new Set(accessibleTopicIds);
  const completedTopics = studyProgress.filter(
    (p) => (p.status === "COMPLETED" || p.status === "MASTERED") && accessibleSet.has(p.topicId)
  ).length;

  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
  const coveragePercent = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
  const consistencyScore = Math.min(100, (user?.streak ?? 0) * 10);
  const readinessScore = Math.round(coveragePercent * 0.4 + accuracy * 0.4 + consistencyScore * 0.2);

  let examCountdown = null;
  if (profile?.targetExamDate) {
    const daysLeft = Math.ceil((profile.targetExamDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    examCountdown = {
      certName: lastActivity?.topic.chapter.certification.name ?? null,
      daysLeft,
    };
  }

  const doneMinutes = todayProgress.reduce((sum, p) => sum + p.timeSpent, 0);
  const goalMinutes = profile?.dailyGoal ?? 30;

  return {
    readinessScore,
    readinessBand: scoreBand(readinessScore),
    problemsAttempted: { total: totalAttempts, thisWeek: weekAttempts },
    accuracy,
    studyTimeThisMonthMinutes: monthProgress.reduce((sum, p) => sum + p.timeSpent, 0),
    examCountdown,
    dailyGoal: {
      doneMinutes,
      goalMinutes,
      percent: goalMinutes > 0 ? Math.min(100, Math.round((doneMinutes / goalMinutes) * 100)) : 0,
    },
  };
}

export async function getRecentActivity(
  userId: string,
  limit: number = 10
): Promise<RecentActivity[]> {
  const [recentProgress, recentExams] = await Promise.all([
    prisma.studyProgress.findMany({
      where: { userId, lastStudied: { not: null } },
      include: {
        topic: true,
      },
      orderBy: { lastStudied: "desc" },
      take: limit,
    }),
    prisma.examAttempt.findMany({
      where: { userId },
      include: { exam: true },
      orderBy: { completedAt: "desc" },
      take: limit,
    }),
  ]);

  const activities: RecentActivity[] = [
    ...recentProgress.map((p) => ({
      id: p.id,
      type: "lesson" as const,
      title: p.topic.title,
      topic: p.topic.title,
      score: p.score || undefined,
      timestamp: p.lastStudied || p.updatedAt,
    })),
    ...recentExams.map((e) => ({
      id: e.id,
      type: "exam" as const,
      title: e.exam.title,
      score: e.score,
      timestamp: e.completedAt,
    })),
  ];

  return activities
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, limit);
}

export async function getUserAchievements(userId: string): Promise<Achievement[]> {
  return prisma.achievement.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  }) as Promise<Achievement[]>;
}

export async function checkAndAwardAchievements(userId: string) {
  const [user, chapters, mockAttempts, problemsSolvedCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { studyProgress: true, exams: true, achievements: true },
    }),
    getTopicMasteryHeatmap(userId),
    prisma.examAttempt.findMany({
      where: { userId, exam: { examType: "MOCK" } },
      select: { score: true, timeTaken: true },
    }),
    prisma.questionAttempt.count({ where: { userId } }),
  ]);

  if (!user) return;

  const existingTypes = new Set(user.achievements.map((a) => a.type));
  const newAchievements: { userId: string; type: AchievementType; title: string; description: string; icon: string }[] = [];

  function award(type: AchievementType, title: string, description: string, icon: string) {
    if (existingTypes.has(type)) return;
    newAchievements.push({ userId, type, title, description, icon });
    existingTypes.add(type);
  }

  if (user.streak >= 7) award("STREAK_7", "Week Warrior", "Maintained a 7-day study streak", "🔥");
  if (user.streak >= 30) award("STREAK_30", "Monthly Master", "Maintained a 30-day study streak", "🏆");

  const completedTopics = user.studyProgress.filter((p) => p.status === "COMPLETED" || p.status === "MASTERED");
  if (completedTopics.length > 0) award("FIRST_LESSON", "First Steps", "Completed your first lesson", "📚");
  if (completedTopics.length >= 50) award("TOPICS_50", "Half a Century", "Completed 50 topics", "📚");

  if (user.exams.length > 0) award("FIRST_EXAM", "Exam Ready", "Completed your first exam", "📝");
  if (problemsSolvedCount >= 1000) award("PROBLEMS_1000", "Problem Solver", "Solved 1,000 practice problems", "🎯");

  if (chapters) {
    const allTopics = chapters.flatMap((c) => c.topics);
    if (allTopics.length > 0) {
      const masteredTopic = allTopics.find((t) => t.band === "mastered");

      if (masteredTopic) {
        award("TOPIC_MASTERED", `${masteredTopic.title} Master`, `Reached 90%+ mastery on ${masteredTopic.title}`, "✅");
      }
      if (completedTopics.length >= Math.ceil(allTopics.length * 0.5)) {
        award("HALFWAY_TOPICS", "Halfway There", "Completed 50% of your certification's topics", "📖");
      }
      if (completedTopics.length >= allTopics.length) {
        award("ALL_TOPICS_MASTERED", "Course Champion", "Completed every topic in your certification", "🎓");
      }
    }
  }

  if (mockAttempts.length > 0) award("FIRST_MOCK_EXAM", "First Mock Exam", "Completed your first full mock exam", "📊");
  if (mockAttempts.some((a) => a.score >= 75)) award("MOCK_PASS", "Passing Score", "Scored 75%+ on a mock exam", "🏆");
  if (mockAttempts.some((a) => a.timeTaken != null && a.timeTaken < 10800))
    award("MOCK_SPEED", "Speed Demon", "Completed a full mock exam under 3 hours", "⚡");

  if (newAchievements.length > 0) {
    await prisma.achievement.createMany({
      data: newAchievements,
    });
  }

  return newAchievements;
}
