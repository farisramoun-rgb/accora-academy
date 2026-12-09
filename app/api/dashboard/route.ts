import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { routeErrorResponse } from "@/lib/api-error";
import { loadDashboard } from "@/services/dashboard.service";

/** One response for the whole dashboard (stats, achievements, week activity, and the sidebar
 *  summary). Cached per user for 30 s inside `loadDashboard`; progress writes invalidate it. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(await loadDashboard(session.user.id));
  } catch (error) {
    return routeErrorResponse(error, request);
  }
}
