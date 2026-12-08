import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { updateStreak } from "@/services/auth.service";
import { getUserStats } from "@/services/progress.service";
import { getWeekActivity } from "@/services/dashboard.service";
import { invalidateServerCache } from "@/lib/server-cache";

// Manual counterpart to the automatic sign-in streak update (services/auth.service.ts's
// updateStreak, called from lib/auth.ts's signIn callback) — same day-diff logic, so clicking
// "today" is a real, idempotent state change (safe to click more than once a day) rather than a
// separate fabricated counter.
export async function POST() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await updateStreak(session.user.id);
  invalidateServerCache(`dashboard:${session.user.id}`);
  invalidateServerCache(`dashboard-summary:${session.user.id}`);
  invalidateServerCache(`progress:${session.user.id}`);

  const [stats, weekActivity] = await Promise.all([
    getUserStats(session.user.id),
    getWeekActivity(session.user.id),
  ]);

  return NextResponse.json({
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
    weekActivity,
  });
}
