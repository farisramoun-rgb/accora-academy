import { NextResponse } from "next/server";
import { getExamSummary } from "@/services/exam.service";
import { auth } from "@/lib/auth";
import { withServerCache } from "@/lib/server-cache";

/** Cached per user for 30 s; one retry on transient Neon failures (see /api/progress). Written
 *  progress/exam state invalidates dashboard keys on the study paths — exam attempts themselves
 *  are recorded via /api/exams/submit, after which a ≤30 s stale summary is acceptable. */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const key = `exams-summary:${userId}`;
  try {
    const summary = await withServerCache(key, CACHE_TTL_MS, () => getExamSummary(userId));
    return NextResponse.json(summary);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 350));
    const summary = await getExamSummary(userId);
    return NextResponse.json(summary);
  }
}
