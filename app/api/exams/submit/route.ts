import { NextRequest, NextResponse } from "next/server";
import { submitExam } from "@/services/exam.service";
import { auth } from "@/lib/auth";
import { invalidateServerCache } from "@/lib/server-cache";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { examId, answers, timeTaken, timeSpent } = body;

    if (!examId || !answers) {
      return NextResponse.json(
        { error: "Exam ID and answers are required" },
        { status: 400 }
      );
    }

    const result = await submitExam(
      examId,
      session.user.id,
      answers,
      timeTaken,
      timeSpent
    );

    // A submitted attempt changes the exams page totals, the activity feed, and every
    // progress aggregate — drop those cached payloads for this user.
    invalidateServerCache(`exams-summary:${session.user.id}`);
    invalidateServerCache(`dashboard-activity:${session.user.id}`);
    invalidateServerCache(`progress:${session.user.id}`);
    invalidateServerCache(`dashboard:${session.user.id}`);

    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Exam submission failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
