import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { topicId, correctCount, totalCount } = (await request.json()) as {
    topicId: string;
    correctCount: number;
    totalCount: number;
  };

  if (!topicId || !totalCount) {
    return NextResponse.json({ error: "topicId and totalCount are required" }, { status: 400 });
  }

  const score = Math.round((correctCount / totalCount) * 100);

  const progress = await prisma.studyProgress.upsert({
    where: { userId_topicId: { userId: session.user.id, topicId } },
    update: { score, lastStudied: new Date(), reviewCount: { increment: 1 } },
    create: {
      userId: session.user.id,
      topicId,
      status: "IN_PROGRESS",
      score,
      lastStudied: new Date(),
      reviewCount: 1,
    },
  });

  return NextResponse.json({ data: progress });
}
