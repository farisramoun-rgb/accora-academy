import { NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { requestRefund } from "@/services/support-actions.service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };

  try {
    const result = await requestRefund({
      paymentId: id,
      reason: reason?.trim() || undefined,
      requestedById: session.user.id,
      requestedByName: session.user.name,
    });
    return NextResponse.json({ data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Refund failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
