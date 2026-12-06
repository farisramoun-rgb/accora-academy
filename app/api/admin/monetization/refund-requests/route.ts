import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listRefundRequests } from "@/services/support-actions.service";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await listRefundRequests("PENDING");
  return NextResponse.json({ data });
}
