import { NextRequest, NextResponse } from "next/server";
import { generateExam } from "@/services/exam.service";
import { auth } from "@/lib/auth";
import { canAccessCertification, canStartNewMockExam, getUserEntitlement } from "@/services/entitlement.service";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { certificationId, questionCount, timeLimit, difficulty, topicIds, examType, tutorMode } = body;

    if (!certificationId) {
      return NextResponse.json(
        { error: "Certification ID is required" },
        { status: 400 }
      );
    }

    const hasAccess = await canAccessCertification(session.user.id, certificationId);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "Your plan doesn't include this certification. Upgrade or choose it in Settings > Billing." },
        { status: 403 }
      );
    }

    const normalizedType = (examType ?? "PRACTICE").toUpperCase();

    if (normalizedType === "CUSTOM") {
      const entitlement = await getUserEntitlement(session.user.id);
      if (!entitlement.customQuizBuilder) {
        return NextResponse.json(
          { error: "Custom quiz builder requires the Pro plan or higher." },
          { status: 403 }
        );
      }
    }

    if (normalizedType === "MOCK") {
      const mockGate = await canStartNewMockExam(session.user.id);
      if (!mockGate.allowed) {
        return NextResponse.json({ error: mockGate.reason }, { status: 403 });
      }
    }

    const exam = await generateExam({
      userId: session.user.id,
      certificationId,
      questionCount: questionCount || 20,
      timeLimit,
      difficulty: difficulty || "MIXED",
      topicIds,
      examType: normalizedType,
      tutorMode,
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
    const message = error instanceof Error ? error.message : "Exam generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
