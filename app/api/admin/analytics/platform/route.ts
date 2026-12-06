import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getPlatformStats } from "@/services/analytics.service";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const stats = await getPlatformStats();
  return NextResponse.json(stats);
}
