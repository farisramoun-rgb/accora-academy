import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updatePricingPlan } from "@/services/monetization.service";
import { logAudit } from "@/lib/audit-log";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.pricingPlan.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  if (body.priceMonthly !== undefined && (typeof body.priceMonthly !== "number" || body.priceMonthly < 0)) {
    return NextResponse.json({ error: "priceMonthly must be a non-negative number (cents)" }, { status: 400 });
  }

  const plan = await updatePricingPlan(id, {
    name: body.name,
    description: body.description,
    priceMonthly: body.priceMonthly,
    priceYearly: body.priceYearly,
    features: body.features,
    isActive: body.isActive,
    isPopular: body.isPopular,
    sortOrder: body.sortOrder,
  });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "PRICING_PLAN_UPDATE",
    targetLabel: plan.name,
    metadata: { planKey: plan.planKey, changes: body },
  });

  return NextResponse.json({ data: plan });
}
