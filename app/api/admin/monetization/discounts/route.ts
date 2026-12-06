import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listDiscountCodes, createDiscountCode } from "@/services/monetization.service";
import { logAudit } from "@/lib/audit-log";
import type { Plan, DiscountType } from "@prisma/client";

const VALID_PLANS: Plan[] = ["STARTER", "PRO", "ELITE", "UNLIMITED"];
const VALID_TYPES: DiscountType[] = ["PERCENT", "FIXED"];

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const discounts = await listDiscountCodes();
  return NextResponse.json({ data: discounts });
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { code, description, discountType, value, appliesToPlans, maxRedemptions, expiresAt } = body as {
    code?: string;
    description?: string;
    discountType?: string;
    value?: number;
    appliesToPlans?: string[];
    maxRedemptions?: number;
    expiresAt?: string;
  };

  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "Code is required" }, { status: 400 });
  }
  if (!discountType || !VALID_TYPES.includes(discountType as DiscountType)) {
    return NextResponse.json({ error: "discountType must be PERCENT or FIXED" }, { status: 400 });
  }
  if (typeof value !== "number" || value <= 0) {
    return NextResponse.json({ error: "value must be a positive number" }, { status: 400 });
  }
  if (appliesToPlans && !appliesToPlans.every((p) => VALID_PLANS.includes(p as Plan))) {
    return NextResponse.json({ error: "Invalid plan in appliesToPlans" }, { status: 400 });
  }

  try {
    const discount = await createDiscountCode({
      code,
      description,
      discountType: discountType as DiscountType,
      value,
      appliesToPlans: appliesToPlans as Plan[] | undefined,
      maxRedemptions,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      createdById: session.user.id,
    });

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "DISCOUNT_CODE_CREATE",
      targetLabel: discount.code,
      metadata: { discountType, value, appliesToPlans, maxRedemptions },
    });

    return NextResponse.json({ data: discount }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
