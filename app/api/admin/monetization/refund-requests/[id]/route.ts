import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { approveRefundRequest, denyRefundRequest } from "@/services/support-actions.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { decision, note } = (await request.json().catch(() => ({}))) as { decision?: string; note?: string };
  if (decision !== "APPROVE" && decision !== "DENY") {
    return NextResponse.json({ error: "decision must be APPROVE or DENY" }, { status: 400 });
  }

  try {
    const data =
      decision === "APPROVE"
        ? await approveRefundRequest(id, session.user.id, session.user.name)
        : await denyRefundRequest(id, session.user.id, note, session.user.name);
    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Operation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
