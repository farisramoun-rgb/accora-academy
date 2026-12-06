import { NextRequest, NextResponse } from "next/server";
import { getExamResults } from "@/services/exam.service";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const results = await getExamResults(session.user.id);
    return NextResponse.json({ data: results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch results";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
