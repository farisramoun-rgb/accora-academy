import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeUserStats, getUserAchievements } from "@/services/progress.service";
import { computeWeekActivity } from "@/services/dashboard.service";
import { getAccessibleTopicIds } from "@/services/entitlement.service";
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
    // The user's progress rows and user row are needed by both stats and week activity. Loading
    // them once here (instead of once per helper) removes four queries from every dashboard load.
    const [accessibleTopicIds, studyProgress, examAttempts, flashcards, user, achievements] =
      await Promise.all([
        getAccessibleTopicIds(userId),
        prisma.studyProgress.findMany({ where: { userId } }),
        prisma.examAttempt.findMany({ where: { userId } }),
        prisma.flashcard.findMany({ where: { userId } }),
        prisma.user.findUnique({ where: { id: userId } }),
        getUserAchievements(userId),
      ]);

    const stats = computeUserStats({
      accessibleTopicIds,
      studyProgress,
      examAttempts,
      flashcards,
      user,
    });
    const weekActivity = computeWeekActivity(studyProgress, user?.lastActiveAt ?? null);

    return { stats, achievements, weekActivity };
  });

  return NextResponse.json(payload);
}
