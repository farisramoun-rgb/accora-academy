import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { updateDiscountCode, deleteDiscountCode } from "@/services/monetization.service";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.discountCode.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Discount code not found" }, { status: 404 });
  }

  const body = await request.json();
  const discount = await updateDiscountCode(id, {
    isActive: body.isActive,
    expiresAt: body.expiresAt === null ? null : body.expiresAt ? new Date(body.expiresAt) : undefined,
    maxRedemptions: body.maxRedemptions,
    description: body.description,
  });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "DISCOUNT_CODE_UPDATE",
    targetLabel: discount.code,
    metadata: { changes: body },
  });

  return NextResponse.json({ data: discount });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.discountCode.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Discount code not found" }, { status: 404 });
  }

  await deleteDiscountCode(id);

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "DISCOUNT_CODE_DELETE",
    targetLabel: existing.code,
  });

  return NextResponse.json({ success: true });
}
