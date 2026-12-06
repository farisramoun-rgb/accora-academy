import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { dailyGoal, weeklyGoal, targetExamDate } = body as {
    dailyGoal?: number;
    weeklyGoal?: number;
    targetExamDate?: string | null;
  };

  const data: {
    dailyGoal?: number;
    weeklyGoal?: number;
    targetExamDate?: Date | null;
  } = {};
  if (typeof dailyGoal === "number" && dailyGoal > 0) data.dailyGoal = dailyGoal;
  if (typeof weeklyGoal === "number" && weeklyGoal > 0) data.weeklyGoal = weeklyGoal;
  if (targetExamDate !== undefined) {
    data.targetExamDate = targetExamDate ? new Date(targetExamDate) : null;
  }

  const profile = await prisma.profile.upsert({
    where: { userId: session.user.id },
    update: data,
    create: {
      userId: session.user.id,
      dailyGoal: data.dailyGoal ?? 30,
      weeklyGoal: data.weeklyGoal ?? 5,
      targetExamDate: data.targetExamDate ?? null,
    },
  });

  return NextResponse.json({ data: profile });
}
