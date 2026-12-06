import { NextRequest, NextResponse } from "next/server";
import { getExamById } from "@/services/exam.service";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { examId } = await params;
  const exam = await getExamById(examId);

  if (!exam || exam.userId !== session.user.id) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  if (exam.isCompleted) {
    return NextResponse.json({ data: exam });
  }

  return NextResponse.json({
    data: {
      ...exam,
      questions: exam.questions.map((q) => ({
        ...q,
        correctAnswer: undefined,
        explanation: undefined,
        distractorRationale: undefined,
      })),
    },
  });
}
