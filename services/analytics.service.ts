import { prisma } from "@/lib/prisma";

export async function getPlatformStats() {
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers7d,
    activeUsers30d,
    scoredProgress,
    examAttempts,
    subscriptions,
    progressStatusCounts,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "USER" } }),
    prisma.user.count({ where: { role: "USER", lastActiveAt: { gte: d7 } } }),
    prisma.user.count({ where: { role: "USER", lastActiveAt: { gte: d30 } } }),
    prisma.studyProgress.findMany({ where: { score: { not: null } }, select: { score: true } }),
    prisma.examAttempt.findMany({ select: { score: true, passed: true } }),
    prisma.subscription.findMany({ select: { plan: true, status: true } }),
    prisma.studyProgress.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const avgStudyScore =
    scoredProgress.length > 0
      ? Math.round(scoredProgress.reduce((s, p) => s + (p.score ?? 0), 0) / scoredProgress.length)
      : null;

  const avgExamScore =
    examAttempts.length > 0
      ? Math.round(examAttempts.reduce((s, a) => s + a.score, 0) / examAttempts.length)
      : null;

  const examPassRate =
    examAttempts.length > 0
      ? Math.round((examAttempts.filter((a) => a.passed).length / examAttempts.length) * 100)
      : null;

  const planDistribution = { FREE: 0, STARTER: 0, PRO: 0, ELITE: 0, UNLIMITED: 0 } as Record<string, number>;
  let canceledCount = 0;
  for (const s of subscriptions) {
    planDistribution[s.plan] = (planDistribution[s.plan] ?? 0) + 1;
    if (s.status === "CANCELED") canceledCount++;
  }
  const cancellationRate = subscriptions.length > 0 ? Math.round((canceledCount / subscriptions.length) * 100) : null;

  const statusCounts: Record<string, number> = { NOT_STARTED: 0, IN_PROGRESS: 0, COMPLETED: 0, MASTERED: 0 };
  for (const row of progressStatusCounts) statusCounts[row.status] = row._count._all;
  const completedTotal = statusCounts.COMPLETED + statusCounts.MASTERED;
  const totalProgressRows = Object.values(statusCounts).reduce((s, v) => s + v, 0);
  const avgCompletionRate = totalProgressRows > 0 ? Math.round((completedTotal / totalProgressRows) * 100) : null;

  return {
    totalUsers,
    activeUsers7d,
    activeUsers30d,
    avgStudyScore,
    avgExamScore,
    examPassRate,
    avgCompletionRate,
    cancellationRate,
    planDistribution,
    statusCounts,
  };
}

export async function getCohortAnalysis() {
  const users = await prisma.user.findMany({
    where: { role: "USER" },
    select: {
      id: true,
      createdAt: true,
      lastActiveAt: true,
      subscriptions: { select: { plan: true }, orderBy: { createdAt: "desc" }, take: 1 },
      studyProgress: { select: { status: true, score: true } },
    },
  });

  const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  function summarize(group: typeof users) {
    const userCount = group.length;
    if (userCount === 0) {
      return { userCount: 0, avgCompletionPercent: null, avgScore: null, retainedPercent: null };
    }
    let totalCompletion = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let retained = 0;
    for (const u of group) {
      const total = u.studyProgress.length;
      const completed = u.studyProgress.filter((p) => p.status === "COMPLETED" || p.status === "MASTERED").length;
      totalCompletion += total > 0 ? (completed / total) * 100 : 0;
      for (const p of u.studyProgress) {
        if (p.score !== null) {
          scoreSum += p.score;
          scoreCount++;
        }
      }
      if (u.lastActiveAt && u.lastActiveAt >= d30) retained++;
    }
    return {
      userCount,
      avgCompletionPercent: Math.round(totalCompletion / userCount),
      avgScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
      retainedPercent: Math.round((retained / userCount) * 100),
    };
  }

  const byMonth = new Map<string, typeof users>();
  for (const u of users) {
    const key = `${u.createdAt.getFullYear()}-${String(u.createdAt.getMonth() + 1).padStart(2, "0")}`;
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key)!.push(u);
  }
  const signupCohorts = Array.from(byMonth.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 6)
    .map(([month, group]) => ({ label: month, ...summarize(group) }));

  const byPlan = new Map<string, typeof users>();
  for (const u of users) {
    const plan = u.subscriptions[0]?.plan ?? "STARTER";
    if (!byPlan.has(plan)) byPlan.set(plan, []);
    byPlan.get(plan)!.push(u);
  }
  const planCohorts = ["STARTER", "PRO", "ELITE", "UNLIMITED"]
    .filter((p) => byPlan.has(p))
    .map((plan) => ({ label: plan, ...summarize(byPlan.get(plan)!) }));

  return { signupCohorts, planCohorts };
}

export interface TrendPoint {
  date: string; // "MMM d"
  signups: number;
  learners: number;
}

export interface EngagementStats {
  aiSessionsTotal: number;
  aiSessions7d: number;
  aiActiveUsers: number;
  questionsAnswered30d: number;
  examsCompleted30d: number;
  flashcardsTotal: number;
  notesTotal: number;
  avgStreak: number;
  usersWithStreak7: number;
  totalStudyHours: number;
  avgStudyHoursPerActiveUser: number;
}

export interface TrackedUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  status: string;
  plan: string;
  streak: number;
  longestStreak: number;
  lastActiveAt: Date | null;
  createdAt: Date;
  studyTopics: number;
  completedTopics: number;
  studyMinutes: number;
  aiSessions: number;
  questionsAnswered: number;
}

const USER_TRACK_SELECT = {
  id: true,
  name: true,
  email: true,
  image: true,
  status: true,
  streak: true,
  longestStreak: true,
  lastActiveAt: true,
  createdAt: true,
  _count: {
    select: {
      studyProgress: true,
      chatSessions: true,
      questionAttempts: true,
    },
  },
  subscriptions: { select: { plan: true }, orderBy: { createdAt: "desc" as const }, take: 1 },
} as const;

type UserTrackRow = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  status: string;
  streak: number;
  longestStreak: number;
  lastActiveAt: Date | null;
  createdAt: Date;
  _count: { studyProgress: number; chatSessions: number; questionAttempts: number };
  subscriptions: { plan: string }[];
};

type UserTrackDetail = UserTrackRow & { studyProgress: { status: string; timeSpent: number }[] };

function toTrackedUser(u: UserTrackRow): TrackedUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email ?? "",
    image: u.image,
    status: u.status,
    plan: u.subscriptions[0]?.plan ?? "FREE",
    streak: u.streak,
    longestStreak: u.longestStreak,
    lastActiveAt: u.lastActiveAt,
    createdAt: u.createdAt,
    studyTopics: u._count.studyProgress,
    completedTopics: 0,
    studyMinutes: 0,
    aiSessions: u._count.chatSessions,
    questionsAnswered: u._count.questionAttempts,
  };
}

/** Daily signup + learner-activity trend (last 30 days) and engagement totals, plus per-user
 *  tracking rows: the most recently active students and those drifting away (8–30 days quiet). */
export async function getActivityAnalytics() {
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const d8 = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000);
  const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    signups,
    attempts,
    examAttempts,
    chatSessions,
    engagementCounts,
    streakAgg,
    streakRows,
    studyAgg,
    topRows,
    atRiskRows,
  ] = await Promise.all([
    prisma.user.findMany({
      where: { role: "USER", createdAt: { gte: d30 } },
      select: { createdAt: true },
    }),
    prisma.questionAttempt.findMany({
      where: { answeredAt: { gte: d30 } },
      select: { userId: true, answeredAt: true },
    }),
    prisma.examAttempt.findMany({
      where: { completedAt: { gte: d30 } },
      select: { userId: true, completedAt: true },
    }),
    prisma.chatSession.findMany({
      where: { createdAt: { gte: d30 } },
      select: { userId: true, createdAt: true },
    }),
    Promise.all([
      prisma.chatSession.count(),
      prisma.chatSession.count({ where: { createdAt: { gte: d7 } } }),
      prisma.chatSession.groupBy({ by: ["userId"], _count: { _all: true } }),
      prisma.questionAttempt.count({ where: { answeredAt: { gte: d30 } } }),
      prisma.examAttempt.count({ where: { completedAt: { gte: d30 } } }),
      prisma.flashcard.count(),
      prisma.note.count(),
    ]),
    prisma.user.aggregate({ where: { role: "USER" }, _avg: { streak: true }, _count: { _all: true } }),
    prisma.user.findMany({
      where: { role: "USER", streak: { gte: 7 } },
      select: { streak: true },
    }),
    prisma.studyProgress.aggregate({ _sum: { timeSpent: true } }),
    prisma.user.findMany({
      where: { role: "USER" },
      orderBy: { lastActiveAt: "desc" },
      take: 15,
      select: { ...USER_TRACK_SELECT, studyProgress: { select: { status: true, timeSpent: true } } },
    }),
    prisma.user.findMany({
      where: { role: "USER", lastActiveAt: { gte: d30, lt: d8 } },
      orderBy: { lastActiveAt: "desc" },
      take: 10,
      select: { ...USER_TRACK_SELECT, studyProgress: { select: { status: true, timeSpent: true } } },
    }),
  ]);

  // ---- daily trend (signups + distinct active learners per day, merged from 3 activity sources) --
  const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const buckets = new Map<string, { signups: number; learners: Set<string> }>();
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    buckets.set(dayKey(d), { signups: 0, learners: new Set() });
  }
  for (const u of signups) {
    const b = buckets.get(dayKey(u.createdAt));
    if (b) b.signups += 1;
  }
  for (const a of attempts) {
    const b = buckets.get(dayKey(a.answeredAt));
    if (b) b.learners.add(a.userId);
  }
  for (const e of examAttempts) {
    const b = buckets.get(dayKey(e.completedAt));
    if (b) b.learners.add(e.userId);
  }
  for (const c of chatSessions) {
    const b = buckets.get(dayKey(c.createdAt));
    if (b) b.learners.add(c.userId);
  }
  const trend: TrendPoint[] = Array.from(buckets.entries()).map(([key, b]) => ({
    date: `${key.slice(5, 7)}/${key.slice(8)}`,
    signups: b.signups,
    learners: b.learners.size,
  }));

  // ---- engagement ---------------------------------------------------------------------------------
  const [aiSessionsTotal, aiSessions7d, aiGrouped, questionsAnswered30d, examsCompleted30d, flashcardsTotal, notesTotal] =
    engagementCounts;
  const totalUsers = streakAgg._count._all;
  const avgStreak = streakAgg._avg.streak !== null ? Math.round(streakAgg._avg.streak * 10) / 10 : 0;
  const totalStudySeconds = studyAgg._sum.timeSpent ?? 0;
  const totalStudyHours = Math.round((totalStudySeconds / 3600) * 10) / 10;
  const activeUserBase = Math.max(totalUsers, 1);
  const engagement: EngagementStats = {
    aiSessionsTotal,
    aiSessions7d,
    aiActiveUsers: aiGrouped.length,
    questionsAnswered30d,
    examsCompleted30d,
    flashcardsTotal,
    notesTotal,
    avgStreak,
    usersWithStreak7: streakRows.length,
    totalStudyHours,
    avgStudyHoursPerActiveUser: Math.round((totalStudyHours / activeUserBase) * 10) / 10,
  };

  // ---- tracked users -------------------------------------------------------------------------------
  const enrich = (rows: UserTrackDetail[]) =>
    rows.map((u) => ({
      ...toTrackedUser(u),
      completedTopics: u.studyProgress.filter((p) => p.status === "COMPLETED" || p.status === "MASTERED").length,
      studyMinutes: Math.round(u.studyProgress.reduce((s, p) => s + p.timeSpent, 0) / 60),
    }));
  const topUsers = enrich(topRows);
  const atRiskUsers = enrich(atRiskRows);

  return { trend, engagement, topUsers, atRiskUsers };
}

export async function getContentPerformance(certificationId?: string) {
  const topics = await prisma.topic.findMany({
    where: certificationId ? { chapter: { certificationId } } : undefined,
    select: {
      id: true,
      title: true,
      chapter: { select: { title: true, certification: { select: { name: true } } } },
      studyProgress: { select: { status: true, score: true } },
    },
  });

  const rows = topics
    .map((t) => {
      const total = t.studyProgress.length;
      const completed = t.studyProgress.filter((p) => p.status === "COMPLETED" || p.status === "MASTERED").length;
      const stalled = t.studyProgress.filter((p) => p.status === "IN_PROGRESS").length;
      const scored = t.studyProgress.filter((p) => p.score !== null);
      const avgScore = scored.length > 0 ? Math.round(scored.reduce((s, p) => s + (p.score ?? 0), 0) / scored.length) : null;

      return {
        topicId: t.id,
        title: t.title,
        chapterTitle: t.chapter.title,
        certificationName: t.chapter.certification.name,
        totalAttempts: total,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : null,
        stallRate: total > 0 ? Math.round((stalled / total) * 100) : null,
        avgScore,
      };
    })
    .filter((r) => r.totalAttempts > 0)
    .sort((a, b) => (a.completionRate ?? 100) - (b.completionRate ?? 100));

  return rows;
}
