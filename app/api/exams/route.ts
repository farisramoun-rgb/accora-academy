import { NextRequest, NextResponse } from "next/server";
import { getExams } from "@/services/exam.service";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId") ?? undefined;
  const examType = searchParams.get("type") ?? undefined;

  try {
    const exams = await getExams(session.user.id, { certificationId, examType });
    return NextResponse.json({ data: exams });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch exams";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
