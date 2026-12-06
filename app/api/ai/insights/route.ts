import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { StoredMessage } from "@/types/chat";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const startOfWeek = new Date();
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const [sessionsThisWeek, scoredProgress] = await Promise.all([
    prisma.chatSession.findMany({
      where: { userId, updatedAt: { gte: startOfWeek } },
      select: { topicId: true, messages: true },
    }),
    prisma.studyProgress.findMany({
      where: { userId, score: { not: null } },
      select: { score: true },
    }),
  ]);

  const topicsDiscussed = new Set(
    sessionsThisWeek.map((s) => s.topicId).filter((id): id is string => !!id)
  ).size;

  const questionsAsked = sessionsThisWeek.reduce((sum, s) => {
    const messages = Array.isArray(s.messages) ? (s.messages as unknown as StoredMessage[]) : [];
    return sum + messages.filter((m) => m.role === "user").length;
  }, 0);

  const practiceAccuracy =
    scoredProgress.length > 0
      ? Math.round(scoredProgress.reduce((sum, p) => sum + (p.score ?? 0), 0) / scoredProgress.length)
      : null;

  return NextResponse.json({
    topicsDiscussed,
    questionsAsked,
    practiceAccuracy,
  });
}
