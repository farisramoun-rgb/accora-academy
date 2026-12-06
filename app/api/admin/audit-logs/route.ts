import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listAuditLogs, listAuditActions } from "@/services/compliance.service";

export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const action = searchParams.get("action") ?? undefined;

  const [logs, actions] = await Promise.all([
    listAuditLogs({ search, action }),
    listAuditActions(),
  ]);

  return NextResponse.json({ data: logs, actions });
}
