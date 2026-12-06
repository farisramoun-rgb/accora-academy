import { prisma } from "@/lib/prisma";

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

  const activeDays = new Set(
    weekProgress.filter((p) => p.lastStudied).map((p) => new Date(p.lastStudied!).getDay())
  );
  if (user?.lastActiveAt && user.lastActiveAt >= startOfWeek) {
    activeDays.add(new Date(user.lastActiveAt).getDay());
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
