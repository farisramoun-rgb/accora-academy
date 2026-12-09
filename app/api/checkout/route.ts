import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPaddleCheckout, cancelPaddleSubscription } from "@/services/payment.service";
import { validateDiscountCode } from "@/services/monetization.service";
import { clearEntitlements } from "@/services/entitlement.service";
import { invalidateServerCache } from "@/lib/server-cache";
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

  // Free is the only plan with no real Paddle price — checked explicitly rather than by
  // `!PLANS[plan].paddlePriceId`, since an unset (but intended-to-exist) Paddle env var for a
  // paid plan also evaluates falsy and would otherwise silently masquerade as free.
  if (plan === "FREE") {
    const existing = await prisma.subscription.findFirst({
      where: { userId: session.user.id },
    });

    // A live Paddle subscription can't be downgraded locally: cancel at period end via Paddle
    // and let the webhook drop the plan to FREE when the period actually ends. Downgrading the
    // row here would just be overwritten by the next subscription.updated event.
    if (existing?.paddleSubscriptionId && existing.status !== "CANCELED" && !existing.cancelAtPeriodEnd) {
      await cancelPaddleSubscription(session.user.id);
      return NextResponse.json({ downgraded: true, plan: existing.plan, cancelAtPeriodEnd: true });
    }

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
    invalidateServerCache(`subscription:${session.user.id}`);
    return NextResponse.json({ downgraded: true, plan: "FREE" });
  }

  try {
    const checkout = await createPaddleCheckout(session.user.id, plan, billingInterval, discountCode);
    return NextResponse.json({
      transactionId: checkout.transactionId,
      url: checkout.checkoutUrl,
      // The signed-in user's own Paddle customer ID, for Paddle.js `pwCustomer` (Retain).
      paddleCustomerId: checkout.customerId,
    });
  } catch (error) {
    logger.error("Paddle checkout creation failed", error as Error, { plan, discountCode });
    // Surface the specific config/API error (no secrets in these messages) instead of a generic
    // failure — "missing PADDLE_API_KEY" / "isn't configured for this plan" is actionable, a
    // blanket 500 is not.
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not start checkout. Please try again momentarily.",
      },
      { status: 502 }
    );
  }
}
