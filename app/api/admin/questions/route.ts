import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { QuestionType } from "@prisma/client";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const topicId = searchParams.get("topicId") ?? undefined;
  const certificationId = searchParams.get("certificationId") ?? undefined;
  const difficulty = searchParams.get("difficulty") ?? undefined;
  const type = (searchParams.get("type") as QuestionType | null) ?? undefined;
  const search = searchParams.get("search") ?? undefined;

  const questions = await prisma.question.findMany({
    where: {
      ...(topicId ? { topicId } : {}),
      ...(certificationId ? { certificationId } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(type ? { type } : {}),
      ...(search ? { question: { contains: search, mode: "insensitive" } } : {}),
    },
    include: {
      topic: { select: { id: true, title: true } },
      certification: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: questions });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const {
    topicId,
    certificationId,
    type,
    difficulty,
    problemType,
    question,
    options,
    correctAnswer,
    explanation,
    distractorRationale,
    tbsScenario,
    tbsTasks,
    isPublished,
  } = body;

  if (!question || !type) {
    return NextResponse.json({ error: "question and type are required" }, { status: 400 });
  }
  if (type === "MCQ" && (!options || !correctAnswer)) {
    return NextResponse.json({ error: "MCQ questions require options and a correctAnswer" }, { status: 400 });
  }

  const created = await prisma.question.create({
    data: {
      topicId: topicId || null,
      certificationId: certificationId || null,
      type,
      difficulty: difficulty || "MEDIUM",
      problemType: problemType || null,
      question,
      options: options ?? undefined,
      correctAnswer: correctAnswer || null,
      explanation: explanation || null,
      distractorRationale: distractorRationale ?? undefined,
      tbsScenario: tbsScenario || null,
      tbsTasks: tbsTasks ?? undefined,
      isPublished: !!isPublished,
      createdBy: session.user.name ?? session.user.email ?? undefined,
    },
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
