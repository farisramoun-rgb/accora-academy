import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface ActivityItem {
  type: "exam" | "study";
  title: string;
  subtitle: string;
  timestamp: string;
  href: string;
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const [attempts, progress] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId },
      include: { exam: { select: { id: true, title: true } } },
      orderBy: { completedAt: "desc" },
      take: 6,
    }),
    prisma.studyProgress.findMany({
      where: { userId, lastStudied: { not: null } },
      include: { topic: { include: { chapter: true } } },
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

  const merged = [...examItems, ...studyItems]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  return NextResponse.json({ data: merged });
}
