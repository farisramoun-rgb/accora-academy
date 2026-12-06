import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getIntegrationStatus } from "@/services/monetization.service";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ data: getIntegrationStatus() });
}
