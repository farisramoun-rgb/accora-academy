import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { withServerCache } from "@/lib/server-cache";

interface ActivityItem {
  type: "exam" | "study";
  title: string;
  subtitle: string;
  timestamp: string;
  href: string;
}

async function computeActivity(userId: string): Promise<ActivityItem[]> {
  const [attempts, progress] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId },
      include: { exam: { select: { id: true, title: true } } },
      orderBy: { completedAt: "desc" },
      take: 6,
    }),
    prisma.studyProgress.findMany({
      where: { userId, lastStudied: { not: null } },
      select: {
        status: true,
        score: true,
        lastStudied: true,
        topic: { select: { slug: true, title: true, chapter: { select: { slug: true } } } },
      },
      orderBy: { lastStudied: "desc" },
      take: 6,
    }),
  ]);

  const examItems: ActivityItem[] = attempts.map((a) => ({
    type: "exam",
    title: `Completed ${a.exam.title}`,
    subtitle: `${Math.round(a.score)}% Score${a.timeTaken ? ` • ${Math.round(a.timeTaken / 60)}m` : ""}`,
    timestamp: a.completedAt.toISOString(),
    href: `/exams/${a.exam.id}/results?attemptId=${a.id}`,
  }));

  const studyItems: ActivityItem[] = progress.map((p) => ({
    type: "study",
    title:
      p.status === "COMPLETED" || p.status === "MASTERED"
        ? `Completed ${p.topic.title}`
        : `Started ${p.topic.title}`,
    subtitle: p.score !== null ? `Score improved to ${Math.round(p.score)}%` : "In Progress",
    timestamp: p.lastStudied!.toISOString(),
    href: `/study/${p.topic.chapter.slug}/${p.topic.slug}`,
  }));

  return [...examItems, ...studyItems]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  // Cached per user for 30 s — the exams page requests this on every visit alongside two other
  // routes; a transient failure retries once instead of surfacing as a 1101.
  try {
    const merged = await withServerCache(`dashboard-activity:${userId}`, 30_000, () =>
      computeActivity(userId)
    );
    return NextResponse.json({ data: merged });
  } catch {
    // Brief pause: the failures come in short bursts (Neon endpoint rejecting fetches), and an
    // immediate retry usually lands inside the same burst.
    await new Promise((resolve) => setTimeout(resolve, 350));
    const merged = await computeActivity(userId);
    return NextResponse.json({ data: merged });
  }
}
