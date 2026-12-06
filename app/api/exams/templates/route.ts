import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listAvailableTemplates } from "@/services/exam-template.service";
import { getUserEntitlement } from "@/services/entitlement.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId") ?? undefined;
  const examType = searchParams.get("type") ?? undefined;

  const templates = await listAvailableTemplates(session.user.id, certificationId);
  let filtered = examType ? templates.filter((t) => t.examType === examType) : templates;

  if (examType === "MOCK") {
    const entitlement = await getUserEntitlement(session.user.id);
    if (entitlement.mockExamAccessCount !== null) {
      filtered = [...filtered]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .slice(0, entitlement.mockExamAccessCount);
    }
  }

  return NextResponse.json({ data: filtered });
}
