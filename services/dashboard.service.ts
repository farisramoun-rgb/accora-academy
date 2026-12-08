import { prisma } from "@/lib/prisma";
import { getServerCache, setServerCache } from "@/lib/server-cache";
import { computeUserStats, getUserAchievements } from "@/services/progress.service";
import {
  computeAccessibleTopicIdsFromScopes,
  getUserEntitlement,
} from "@/services/entitlement.service";
import type { Achievement, UserStats } from "@/types/user";

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export interface WeekActivityDay {
  label: string;
  date: string;
  active: boolean;
  isToday: boolean;
}

/** This week's Sun-Sat, with real calendar dates and whether the student was active that day —
 * either they studied a topic, or (for at most today) they signed in / checked in, which
 * already advances the real streak via updateStreak(). Both are genuine recorded activity, so
 * a day the student only checked in still lights up here instead of looking stale next to a
 * streak count that just went up. */
export function computeWeekActivity(
  progress: { lastStudied: Date | null }[],
  lastActiveAt: Date | null
): WeekActivityDay[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  const activeDays = new Set(
    progress
      .filter((p) => p.lastStudied && p.lastStudied >= startOfWeek)
      .map((p) => new Date(p.lastStudied!).getDay())
  );
  if (lastActiveAt && lastActiveAt >= startOfWeek) {
    activeDays.add(new Date(lastActiveAt).getDay());
  }

  return DAY_LABELS.map((label, i) => {
    const date = new Date(startOfWeek);
    date.setDate(startOfWeek.getDate() + i);
    return {
      label,
      date: date.toISOString(),
      active: activeDays.has(i),
      isToday: i === startOfToday.getDay(),
    };
  });
}

/** Standalone variant for callers that don't already hold the user's progress rows. Callers that
 *  do (the dashboard route) should use `computeWeekActivity` directly and skip these queries. */
export async function getWeekActivity(userId: string): Promise<WeekActivityDay[]> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  const [weekProgress, user] = await Promise.all([
    prisma.studyProgress.findMany({
      where: { userId, lastStudied: { gte: startOfWeek } },
      select: { lastStudied: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { lastActiveAt: true } }),
  ]);

  return computeWeekActivity(weekProgress, user?.lastActiveAt ?? null);
}

export interface DashboardSummary {
  streak: number;
  weekActivity: WeekActivityDay[];
  todayGoal: { done: number; goal: number; percent: number };
  nextExam: { certName: string | null; targetExamDate: Date; daysLeft: number } | null;
}

export interface DashboardPayload {
  stats: UserStats;
  achievements: Achievement[];
  weekActivity: WeekActivityDay[];
  summary: DashboardSummary;
}

const DASHBOARD_CACHE_TTL_MS = 30_000;

/** One loader for the whole dashboard: the home page and the sidebar widgets used to hit
 *  `/api/dashboard` and `/api/dashboard/summary` separately, which meant two worker invocations,
 *  two `auth()` calls, and roughly thirteen database queries between them. This resolves
 *  everything in a single parallel batch and memoises it per user for 30 s, so the second caller
 *  is just a JSON read. Progress writes invalidate `dashboard:<userId>` (see study.service.ts,
 *  the quick-check route, and the check-in route).
 *
 *  The entitlement and the published-topic scope list ride in the SAME batch as the rest, and
 *  accessible-topic resolution happens in memory. The previous shape awaited
 *  `getAccessibleTopicIds` first (entitlement round-trip, then its own topics round-trip) before
 *  the batch even started — measured locally at ~170 ms per Neon query from Morocco against
 *  us-east-1, with the first query after idle paying a ~2.3 s wake-up. Folding it into the batch
 *  removes that whole sequential stage from the critical path.
 *
 *  One retry: Neon HTTP queries from Workers fail transiently often enough (intermittent 1101s
 *  observed live on this route) that a single re-run turns most of those into a slightly slower
 *  200 instead of an error page. Failures are never cached. */
export async function loadDashboard(userId: string): Promise<DashboardPayload> {
  const key = `dashboard:${userId}`;
  const cached = getServerCache<DashboardPayload>(key);
  if (cached !== undefined) return cached;

  try {
    const value = await computeDashboard(userId);
    setServerCache(key, value, DASHBOARD_CACHE_TTL_MS);
    return value;
  } catch (error) {
    // Brief pause: the failures come in short bursts (Neon endpoint rejecting fetches), and an
    // immediate retry usually lands inside the same burst.
    await new Promise((resolve) => setTimeout(resolve, 350));
    const value = await computeDashboard(userId);
    setServerCache(key, value, DASHBOARD_CACHE_TTL_MS);
    return value;
  }
}

async function computeDashboard(userId: string): Promise<DashboardPayload> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    entitlement,
    topicScopes,
    studyProgress,
    examAttempts,
    flashcards,
    user,
    profile,
    achievements,
    lastActivity,
  ] = await Promise.all([
    getUserEntitlement(userId),
    prisma.topic.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        order: true,
        chapter: { select: { certificationId: true, bookId: true, order: true } },
      },
    }),
    prisma.studyProgress.findMany({
      where: { userId },
      select: { topicId: true, status: true, timeSpent: true, lastStudied: true },
    }),
    prisma.examAttempt.findMany({ where: { userId }, select: { score: true } }),
    prisma.flashcard.findMany({ where: { userId }, select: { reviewCount: true } }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { streak: true, longestStreak: true, lastActiveAt: true },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: { dailyGoal: true, targetExamDate: true },
    }),
    getUserAchievements(userId),
    prisma.studyProgress.findFirst({
      where: { userId },
      orderBy: { lastStudied: "desc" },
      select: {
        topic: { select: { chapter: { select: { certification: { select: { name: true } } } } } },
      },
    }),
  ]);

  const accessibleTopicIds = computeAccessibleTopicIdsFromScopes(entitlement, topicScopes);

  const stats = computeUserStats({
    accessibleTopicIds,
    studyProgress,
    examAttempts,
    flashcards,
    user,
  });
  const weekActivity = computeWeekActivity(studyProgress, user?.lastActiveAt ?? null);

  // Today's minutes come straight from the progress rows already in memory instead of a
  // separate "lastStudied >= today" query.
  const todayDone = studyProgress
    .filter((p) => p.lastStudied && p.lastStudied >= startOfToday)
    .reduce((sum, p) => sum + p.timeSpent, 0);
  const dailyGoal = profile?.dailyGoal ?? 30;

  let nextExam: DashboardSummary["nextExam"] = null;
  if (profile?.targetExamDate) {
    nextExam = {
      certName: lastActivity?.topic.chapter.certification.name ?? null,
      targetExamDate: profile.targetExamDate,
      daysLeft: Math.ceil((profile.targetExamDate.getTime() - Date.now()) / 86_400_000),
    };
  }

  return {
    stats,
    achievements,
    weekActivity,
    summary: {
      streak: user?.streak ?? 0,
      weekActivity,
      todayGoal: {
        done: todayDone,
        goal: dailyGoal,
        percent: dailyGoal > 0 ? Math.min(100, Math.round((todayDone / dailyGoal) * 100)) : 0,
      },
      nextExam,
    },
  };
}
