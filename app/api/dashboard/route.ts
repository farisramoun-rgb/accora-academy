import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserStats, getUserAchievements } from "@/services/progress.service";
import { getWeekActivity } from "@/services/dashboard.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [stats, achievements, weekActivity] = await Promise.all([
    getUserStats(userId),
    getUserAchievements(userId),
    getWeekActivity(userId),
  ]);

  return NextResponse.json({ stats, achievements, weekActivity });
}
