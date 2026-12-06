import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { refundPayment } from "@/services/monetization.service";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const reason = typeof body.reason === "string" ? body.reason : undefined;

  const payment = await prisma.payment.findUnique({ where: { id }, include: { user: true } });
  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  try {
    const refunded = await refundPayment(id, reason);

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "PAYMENT_REFUND",
      targetUserId: payment.userId,
      targetLabel: payment.user.email ?? payment.user.name ?? payment.userId,
      metadata: { paymentId: id, amount: payment.amount, reason },
    });

    return NextResponse.json({ data: refunded });
  } catch (error) {
    logger.error("Refund failed", error as Error, { paymentId: id });
    return NextResponse.json(
      { error: (error as Error).message || "Refund could not be processed. Check Stripe configuration." },
      { status: 502 }
    );
  }
}
