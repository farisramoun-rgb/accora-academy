import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getActivityAnalytics } from "@/services/analytics.service";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const activity = await getActivityAnalytics();
  return NextResponse.json(activity);
}
