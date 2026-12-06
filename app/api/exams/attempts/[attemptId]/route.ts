import { NextRequest, NextResponse } from "next/server";
import { getAttemptDetail, getTopicBreakdown } from "@/services/exam.service";
import { getUserEntitlement } from "@/services/entitlement.service";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { attemptId } = await params;
  const detail = await getAttemptDetail(attemptId, session.user.id);

  if (!detail) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  const entitlement = await getUserEntitlement(session.user.id);
  const topicBreakdown = entitlement.topicBreakdown
    ? await getTopicBreakdown(attemptId, session.user.id)
    : null;

  return NextResponse.json({ data: { ...detail, topicBreakdown } });
}
