import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { startTemplate } from "@/services/exam-template.service";
import { captureServerEvent } from "@/lib/posthog-server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const exam = await startTemplate(id, session.user.id);
    await captureServerEvent(session.user.id, "mock exam started", {
      exam_id: exam.id,
      template_id: id,
      exam_title: exam.title,
    });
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
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start exam";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
