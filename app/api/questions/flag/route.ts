import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserEntitlement } from "@/services/entitlement.service";
import { flagQuestion, unflagQuestion } from "@/services/question-review.service";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const entitlement = await getUserEntitlement(session.user.id);
  if (!entitlement.problemReview) {
    return NextResponse.json(
      { error: "Flagging problems for review requires the Pro plan or higher." },
      { status: 403 }
    );
  }

  const { questionId, note } = (await request.json()) as { questionId: string; note?: string };
  if (!questionId) {
    return NextResponse.json({ error: "questionId is required" }, { status: 400 });
  }

  const flag = await flagQuestion(session.user.id, questionId, note);
  return NextResponse.json({ data: flag });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { questionId } = (await request.json()) as { questionId: string };
  if (!questionId) {
    return NextResponse.json({ error: "questionId is required" }, { status: 400 });
  }

  await unflagQuestion(session.user.id, questionId);
  return NextResponse.json({ data: { success: true } });
}
