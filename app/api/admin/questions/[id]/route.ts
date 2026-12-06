import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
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

  const data: Prisma.QuestionUpdateInput = {};
  if (topicId !== undefined) data.topic = topicId ? { connect: { id: topicId } } : { disconnect: true };
  if (certificationId !== undefined)
    data.certification = certificationId ? { connect: { id: certificationId } } : { disconnect: true };
  if (type !== undefined) data.type = type;
  if (difficulty !== undefined) data.difficulty = difficulty;
  if (problemType !== undefined) data.problemType = problemType || null;
  if (question !== undefined) data.question = question;
  if (options !== undefined) data.options = options;
  if (correctAnswer !== undefined) data.correctAnswer = correctAnswer;
  if (explanation !== undefined) data.explanation = explanation;
  if (distractorRationale !== undefined) data.distractorRationale = distractorRationale;
  if (tbsScenario !== undefined) data.tbsScenario = tbsScenario;
  if (tbsTasks !== undefined) data.tbsTasks = tbsTasks;
  if (isPublished !== undefined) data.isPublished = isPublished;

  const updated = await prisma.question.update({ where: { id }, data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.question.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
