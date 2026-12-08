import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWeekActivity } from "@/services/dashboard.service";
import { withServerCache } from "@/lib/server-cache";

/** Cached per user for 30 s — see app/api/dashboard/route.ts for the rationale. */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const payload = await withServerCache(`dashboard-summary:${userId}`, CACHE_TTL_MS, async () => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [user, profile, weekActivity, todayProgress, lastActivity] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { streak: true } }),
      prisma.profile.findUnique({ where: { userId } }),
      getWeekActivity(userId),
      prisma.studyProgress.findMany({
        where: { userId, lastStudied: { gte: startOfToday } },
        select: { timeSpent: true },
      }),
      prisma.studyProgress.findFirst({
        where: { userId },
        orderBy: { lastStudied: "desc" },
        include: { topic: { include: { chapter: { include: { certification: true } } } } },
      }),
    ]);

    const todayDone = todayProgress.reduce((sum, p) => sum + p.timeSpent, 0);
    const dailyGoal = profile?.dailyGoal ?? 30;

    let nextExam = null;
    if (profile?.targetExamDate) {
      const daysLeft = Math.ceil(
        (profile.targetExamDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      nextExam = {
        certName: lastActivity?.topic.chapter.certification.name ?? null,
        targetExamDate: profile.targetExamDate,
        daysLeft,
      };
    }

    return {
      streak: user?.streak ?? 0,
      weekActivity,
      todayGoal: {
        done: todayDone,
        goal: dailyGoal,
        percent: dailyGoal > 0 ? Math.min(100, Math.round((todayDone / dailyGoal) * 100)) : 0,
      },
      nextExam,
    };
  });

  return NextResponse.json(payload);
}
