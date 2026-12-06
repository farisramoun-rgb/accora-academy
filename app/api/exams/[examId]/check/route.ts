import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { examId } = await params;
  const { questionId, answer } = (await request.json()) as { questionId: string; answer: string };

  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam || exam.userId !== session.user.id) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }
  if (!exam.tutorMode) {
    return NextResponse.json({ error: "Tutor mode isn't enabled for this exam" }, { status: 400 });
  }

  const question = await prisma.examQuestion.findUnique({ where: { id: questionId } });
  if (!question || question.examId !== examId) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  return NextResponse.json({
    data: {
      isCorrect: answer === question.correctAnswer,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      distractorRationale: question.distractorRationale,
    },
  });
}
