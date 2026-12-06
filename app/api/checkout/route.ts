import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createCheckoutSession } from "@/services/payment.service";
import { validateDiscountCode } from "@/services/monetization.service";
import { clearEntitlements } from "@/services/entitlement.service";
import { PLANS, type PlanType } from "@/lib/stripe";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { plan, discountCode, interval } = (await request.json()) as {
    plan: PlanType;
    discountCode?: string;
    interval?: "monthly" | "yearly";
  };
  if (!plan || !(plan in PLANS)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }
  const billingInterval = interval === "yearly" ? "yearly" : "monthly";

  if (discountCode) {
    const result = await validateDiscountCode(discountCode, plan);
    if (!result.valid) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
  }

  // Free is the only plan with no real Stripe price — checked explicitly rather than by
  // `!PLANS[plan].stripePriceId`, since an unset (but intended-to-exist) Stripe env var for a
  // paid plan also evaluates falsy and would otherwise silently masquerade as free.
  if (plan === "FREE") {
    const existing = await prisma.subscription.findFirst({
      where: { userId: session.user.id },
    });
    const planChanged = existing?.plan !== "FREE";
    if (existing) {
      await prisma.subscription.update({
        where: { id: existing.id },
        data: { plan: "FREE", status: "ACTIVE", cancelAtPeriodEnd: false },
      });
    } else {
      await prisma.subscription.create({
        data: { userId: session.user.id, plan: "FREE", status: "ACTIVE" },
      });
    }
    if (planChanged) await clearEntitlements(session.user.id);
    return NextResponse.json({ downgraded: true, plan: "FREE" });
  }

  try {
    const checkoutSession = await createCheckoutSession(session.user.id, plan, billingInterval, discountCode);
    return NextResponse.json({ url: checkoutSession.url });
  } catch (error) {
    logger.error("Checkout session creation failed", error as Error, { plan, discountCode });
    return NextResponse.json(
      { error: "Could not start checkout. Billing isn't fully configured in this environment yet." },
      { status: 500 }
    );
  }
}
