import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserStats, getUserAchievements } from "@/services/progress.service";
import { getWeekActivity } from "@/services/dashboard.service";
import { withServerCache } from "@/lib/server-cache";

/** Cached per user for 30 s. The dashboard is the first thing every signed-in student loads, and
 *  this route fans out into several Prisma queries — on the Workers free plan (10 ms CPU per
 *  request) that repeated work is the difference between a response and a 1102. Progress writes
 *  invalidate this key (see services/study.service.ts and app/api/study/quick-check-result). */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const payload = await withServerCache(`dashboard:${userId}`, CACHE_TTL_MS, async () => {
    const [stats, achievements, weekActivity] = await Promise.all([
      getUserStats(userId),
      getUserAchievements(userId),
      getWeekActivity(userId),
    ]);
    return { stats, achievements, weekActivity };
  });

  return NextResponse.json(payload);
}
