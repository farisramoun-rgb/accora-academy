import { prisma } from "@/lib/prisma";
import { stripe, PLANS, type PlanType } from "@/lib/stripe";
import { logAudit } from "@/lib/audit-log";
import { logger } from "@/lib/logger";
import { clearEntitlements } from "@/services/entitlement.service";
import { refundPayment } from "@/services/monetization.service";
import { REFUND_AUTO_APPROVE_THRESHOLD_CENTS } from "@/lib/support-constants";

export { REFUND_AUTO_APPROVE_THRESHOLD_CENTS };

// ---------- Refunds ----------

export async function requestRefund(input: { paymentId: string; reason?: string; requestedById: string; requestedByName?: string | null }) {
  const payment = await prisma.payment.findUnique({ where: { id: input.paymentId }, include: { user: true } });
  if (!payment) throw new Error("Payment not found");
  if (payment.status === "REFUNDED") throw new Error("Payment is already refunded");

  if (payment.amount <= REFUND_AUTO_APPROVE_THRESHOLD_CENTS) {
    const refunded = await refundPayment(input.paymentId, input.reason);
    await logAudit({
      actorId: input.requestedById,
      actorName: input.requestedByName,
      action: "SUPPORT_REFUND_EXECUTED",
      targetUserId: payment.userId,
      targetLabel: payment.user.email ?? payment.user.name ?? payment.userId,
      metadata: { paymentId: input.paymentId, amount: payment.amount, reason: input.reason },
    });
    return { executed: true as const, payment: refunded };
  }

  const request = await prisma.refundRequest.create({
    data: {
      paymentId: input.paymentId,
      amount: payment.amount,
      reason: input.reason,
      requestedById: input.requestedById,
    },
  });
  await logAudit({
    actorId: input.requestedById,
    actorName: input.requestedByName,
    action: "SUPPORT_REFUND_REQUESTED",
    targetUserId: payment.userId,
    targetLabel: payment.user.email ?? payment.user.name ?? payment.userId,
    metadata: { paymentId: input.paymentId, amount: payment.amount, reason: input.reason, refundRequestId: request.id },
  });
  return { executed: false as const, refundRequest: request };
}

export async function listRefundRequests(status: "PENDING" | "APPROVED" | "DENIED" = "PENDING") {
  return prisma.refundRequest.findMany({
    where: { status },
    include: {
      payment: { include: { user: { select: { id: true, name: true, email: true } } } },
      requestedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function approveRefundRequest(requestId: string, approvedById: string, approvedByName?: string | null) {
  const request = await prisma.refundRequest.findUnique({ where: { id: requestId }, include: { payment: { include: { user: true } } } });
  if (!request) throw new Error("Refund request not found");
  if (request.status !== "PENDING") throw new Error("This refund request has already been reviewed");

  await refundPayment(request.paymentId, request.reason ?? undefined);
  const updated = await prisma.refundRequest.update({
    where: { id: requestId },
    data: { status: "APPROVED", reviewedById: approvedById },
  });

  await logAudit({
    actorId: approvedById,
    actorName: approvedByName,
    action: "REFUND_REQUEST_APPROVED",
    targetUserId: request.payment.userId,
    targetLabel: request.payment.user.email ?? request.payment.user.name ?? request.payment.userId,
    metadata: { refundRequestId: requestId, amount: request.amount },
  });
  return updated;
}

export async function denyRefundRequest(requestId: string, deniedById: string, note: string | undefined, deniedByName?: string | null) {
  const request = await prisma.refundRequest.findUnique({ where: { id: requestId }, include: { payment: { include: { user: true } } } });
  if (!request) throw new Error("Refund request not found");
  if (request.status !== "PENDING") throw new Error("This refund request has already been reviewed");

  const updated = await prisma.refundRequest.update({
    where: { id: requestId },
    data: { status: "DENIED", reviewedById: deniedById, reviewNote: note },
  });

  await logAudit({
    actorId: deniedById,
    actorName: deniedByName,
    action: "REFUND_REQUEST_DENIED",
    targetUserId: request.payment.userId,
    targetLabel: request.payment.user.email ?? request.payment.user.name ?? request.payment.userId,
    metadata: { refundRequestId: requestId, note },
  });
  return updated;
}

// ---------- Subscription operations ----------

async function getOrCreateSubscription(userId: string) {
  const existing = await prisma.subscription.findFirst({ where: { userId } });
  if (existing) return existing;
  return prisma.subscription.create({ data: { userId, plan: "FREE", status: "ACTIVE" } });
}

export async function changePlan(userId: string, newPlan: PlanType, actorId: string, actorName?: string | null) {
  const subscription = await getOrCreateSubscription(userId);
  const planChanged = subscription.plan !== newPlan;
  const newPriceId = PLANS[newPlan].stripePriceId;

  if (subscription.stripeSubscriptionId) {
    try {
      if (newPriceId) {
        const stripeSub = await stripe.subscriptions.retrieve(subscription.stripeSubscriptionId);
        const itemId = stripeSub.items.data[0]?.id;
        if (!itemId) throw new Error("Could not find a Stripe subscription item to update");
        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          items: [{ id: itemId, price: newPriceId }],
          proration_behavior: "create_prorations",
        });
      } else {
        // Moving to a plan with no Stripe price (Free) — end the paid Stripe subscription
        // rather than trying to "update" it to a null price.
        await stripe.subscriptions.cancel(subscription.stripeSubscriptionId);
      }
    } catch (error) {
      logger.error("Stripe plan change failed", error as Error, { userId, newPlan });
      throw new Error("Could not update the plan in Stripe. No changes were made.");
    }
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: {
      plan: newPlan,
      status: "ACTIVE",
      stripePriceId: newPriceId ?? null,
      ...(newPriceId ? {} : { stripeSubscriptionId: null }),
    },
  });
  if (planChanged) await clearEntitlements(userId);

  await logAudit({
    actorId,
    actorName,
    action: "SUPPORT_PLAN_CHANGE",
    targetUserId: userId,
    metadata: { from: subscription.plan, to: newPlan },
  });
  return updated;
}

export async function issueCredit(userId: string, amountCents: number, reason: string, actorId: string, actorName?: string | null) {
  if (amountCents <= 0) throw new Error("Credit amount must be positive");
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription?.stripeCustomerId) {
    throw new Error("This user has no Stripe customer on file — a credit can't be issued until they have a billing profile.");
  }

  try {
    await stripe.customers.createBalanceTransaction(subscription.stripeCustomerId, {
      amount: -amountCents,
      currency: "usd",
      description: reason,
    });
  } catch (error) {
    logger.error("Stripe credit issue failed", error as Error, { userId, amountCents });
    throw new Error("Could not issue the credit in Stripe.");
  }

  await logAudit({
    actorId,
    actorName,
    action: "SUPPORT_CREDIT_ISSUED",
    targetUserId: userId,
    metadata: { amountCents, reason },
  });
}

export async function extendTrial(userId: string, days: number, actorId: string, actorName?: string | null) {
  if (days <= 0) throw new Error("Days must be positive");
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription) throw new Error("This user has no subscription record");

  const base = subscription.currentPeriodEnd && subscription.currentPeriodEnd.getTime() > Date.now()
    ? subscription.currentPeriodEnd
    : new Date();
  const newEnd = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

  if (subscription.stripeSubscriptionId) {
    try {
      await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
        trial_end: Math.floor(newEnd.getTime() / 1000),
        proration_behavior: "none",
      });
    } catch (error) {
      logger.error("Stripe trial extension failed", error as Error, { userId, days });
      throw new Error("Could not extend the trial in Stripe. No changes were made.");
    }
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: { status: "TRIALING", currentPeriodEnd: newEnd },
  });

  await logAudit({
    actorId,
    actorName,
    action: "SUPPORT_TRIAL_EXTENDED",
    targetUserId: userId,
    metadata: { days, newEnd: newEnd.toISOString() },
  });
  return updated;
}

export async function cancelSubscription(userId: string, actorId: string, actorName?: string | null) {
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription) throw new Error("This user has no subscription record");

  if (subscription.stripeSubscriptionId) {
    try {
      await stripe.subscriptions.update(subscription.stripeSubscriptionId, { cancel_at_period_end: true });
    } catch (error) {
      logger.error("Stripe cancel failed", error as Error, { userId });
      throw new Error("Could not schedule the cancellation in Stripe.");
    }
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: { cancelAtPeriodEnd: true },
  });

  await logAudit({
    actorId,
    actorName,
    action: "SUPPORT_SUBSCRIPTION_CANCELED",
    targetUserId: userId,
  });
  return updated;
}

export async function reactivateSubscription(userId: string, actorId: string, actorName?: string | null) {
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription) throw new Error("This user has no subscription record");
  if (!subscription.cancelAtPeriodEnd || subscription.status === "CANCELED") {
    throw new Error(
      "This subscription can't be reactivated — it's not on a scheduled cancellation. If it has already fully ended, the student needs to check out again."
    );
  }

  if (subscription.stripeSubscriptionId) {
    try {
      await stripe.subscriptions.update(subscription.stripeSubscriptionId, { cancel_at_period_end: false });
    } catch (error) {
      logger.error("Stripe reactivate failed", error as Error, { userId });
      throw new Error("Could not reactivate the subscription in Stripe.");
    }
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data: { cancelAtPeriodEnd: false },
  });

  await logAudit({
    actorId,
    actorName,
    action: "SUPPORT_SUBSCRIPTION_REACTIVATED",
    targetUserId: userId,
  });
  return updated;
}
