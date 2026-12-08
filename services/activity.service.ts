import { prisma } from "@/lib/prisma";

export interface ActivityDay {
  date: string;
  minutes: number;
}

export interface ActivityMetrics {
  heatmap: ActivityDay[];
  avgDailyMinutesThisWeek: number;
  avgDailyMinutesThisMonth: number;
  mostProductiveDay: string | null;
  totalSessions: number;
  avgSessionLengthMinutes: number;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** UTC-anchored YYYY-MM-DD key. All date bucketing in this file works in UTC calendar days so
 *  "today" and the 90-day window line up consistently regardless of server-local timezone. */
function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Study activity metrics for the last 90 days. "Sessions" and "average session length" are
 * approximated from distinct active study days (there's no separate session-start/end log) —
 * each day with any logged study time counts as one session, and its length is that day's
 * total minutes. This is an honest proxy, not a real session tracker.
 */
export async function getActivityMetrics(userId: string): Promise<ActivityMetrics> {
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startUTC = new Date(todayUTC);
  startUTC.setUTCDate(startUTC.getUTCDate() - 89);

  const rows = await prisma.studyProgress.findMany({
    where: { userId, lastStudied: { gte: startUTC } },
    select: { lastStudied: true, timeSpent: true },
  });

  return computeActivityMetrics(rows, now);
}

/** Pure version for callers that already hold the user's progress rows (the /api/progress
 *  loader) — rows older than the 90-day window are ignored by the bucketing below. */
export function computeActivityMetrics(
  rows: { lastStudied: Date | null; timeSpent: number }[],
  nowArg?: Date
): ActivityMetrics {
  const now = nowArg ?? new Date();
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startUTC = new Date(todayUTC);
  startUTC.setUTCDate(startUTC.getUTCDate() - 89);

  const startOfWeekUTC = new Date(todayUTC);
  startOfWeekUTC.setUTCDate(startOfWeekUTC.getUTCDate() - startOfWeekUTC.getUTCDay());

  const startOfMonthUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const minutesByDate = new Map<string, number>();
  for (const r of rows) {
    if (!r.lastStudied) continue;
    const key = dateKey(r.lastStudied);
    minutesByDate.set(key, (minutesByDate.get(key) ?? 0) + r.timeSpent);
  }

  const heatmap: ActivityDay[] = [];
  for (let i = 0; i < 90; i++) {
    const d = new Date(startUTC);
    d.setUTCDate(startUTC.getUTCDate() + i);
    heatmap.push({ date: dateKey(d), minutes: minutesByDate.get(dateKey(d)) ?? 0 });
  }

  const startOfWeekKey = dateKey(startOfWeekUTC);
  const startOfMonthKey = dateKey(startOfMonthUTC);

  const weekMinutes = heatmap.filter((d) => d.date >= startOfWeekKey).reduce((sum, d) => sum + d.minutes, 0);
  const monthMinutes = heatmap.filter((d) => d.date >= startOfMonthKey).reduce((sum, d) => sum + d.minutes, 0);

  const daysThisWeekSoFar = Math.max(1, todayUTC.getUTCDay() + 1);
  const daysThisMonthSoFar = Math.max(1, now.getUTCDate());

  const minutesByDayOfWeek = new Array(7).fill(0);
  for (const d of heatmap) {
    minutesByDayOfWeek[new Date(`${d.date}T00:00:00.000Z`).getUTCDay()] += d.minutes;
  }
  const bestDayIndex = minutesByDayOfWeek.some((m) => m > 0)
    ? minutesByDayOfWeek.indexOf(Math.max(...minutesByDayOfWeek))
    : null;

  const activeDays = heatmap.filter((d) => d.minutes > 0);
  const totalSessions = activeDays.length;
  const totalMinutes = activeDays.reduce((sum, d) => sum + d.minutes, 0);

  return {
    heatmap,
    avgDailyMinutesThisWeek: Math.round(weekMinutes / daysThisWeekSoFar),
    avgDailyMinutesThisMonth: Math.round(monthMinutes / daysThisMonthSoFar),
    mostProductiveDay: bestDayIndex !== null ? DAY_NAMES[bestDayIndex] : null,
    totalSessions,
    avgSessionLengthMinutes: totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0,
  };
}
