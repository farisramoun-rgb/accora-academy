import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getContentPerformance } from "@/services/analytics.service";

export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId") ?? undefined;

  const rows = await getContentPerformance(certificationId);
  return NextResponse.json({ data: rows });
}
