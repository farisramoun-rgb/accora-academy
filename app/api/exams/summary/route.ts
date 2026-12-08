import { NextResponse } from "next/server";
import { getExamSummary } from "@/services/exam.service";
import { auth } from "@/lib/auth";
import { withServerCache } from "@/lib/server-cache";

/** Cached per user for 30 s (Map + colo layers, one backed-off retry — see lib/server-cache.ts).
 *  Exam submits invalidate the key (app/api/exams/submit/route.ts). */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await withServerCache(`exams-summary:${session.user.id}`, CACHE_TTL_MS, () =>
    getExamSummary(session.user.id)
  );
  return NextResponse.json(summary);
}
