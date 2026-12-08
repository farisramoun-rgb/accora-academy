import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import { clearEntitlements, invalidateEntitlementCache } from "@/services/entitlement.service";

const VALID_PLANS = ["FREE", "STARTER", "PRO", "ELITE", "UNLIMITED"];
const VALID_STATUSES = ["ACTIVE", "CANCELED", "PAST_DUE", "INCOMPLETE", "TRIALING"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { plan, status } = (await request.json()) as { plan?: string; status?: string };

  if (plan && !VALID_PLANS.includes(plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }
  if (status && !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const existing = await prisma.subscription.findFirst({ where: { userId: id } });
  const planChanged = !!plan && existing?.plan !== plan;
  const subscription = existing
    ? await prisma.subscription.update({
        where: { id: existing.id },
        data: {
          plan: (plan as "FREE" | "STARTER" | "PRO" | "ELITE" | "UNLIMITED") ?? undefined,
          status: (status as "ACTIVE" | "CANCELED" | "PAST_DUE" | "INCOMPLETE" | "TRIALING") ?? undefined,
        },
      })
    : await prisma.subscription.create({
        data: {
          userId: id,
          plan: (plan as "FREE" | "STARTER" | "PRO" | "ELITE" | "UNLIMITED") ?? "STARTER",
          status: (status as "ACTIVE" | "CANCELED" | "PAST_DUE" | "INCOMPLETE" | "TRIALING") ?? "ACTIVE",
        },
      });

  if (planChanged) await clearEntitlements(id);
  invalidateEntitlementCache(id);

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "SUBSCRIPTION_OVERRIDE",
    targetUserId: id,
    targetLabel: target.email ?? target.name ?? id,
    metadata: { plan, status },
  });

  return NextResponse.json({ data: subscription });
}
