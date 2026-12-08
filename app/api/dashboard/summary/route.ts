import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { loadDashboard } from "@/services/dashboard.service";

/** The sidebar only needs the summary slice, but it shares `loadDashboard`'s cache entry with
 *  `/api/dashboard`, so whichever request lands first does the work and the other is a JSON read. */
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { summary } = await loadDashboard(session.user.id);
  return NextResponse.json(summary);
}
