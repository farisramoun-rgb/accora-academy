import { PLANS } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { captureServerEvent } from "@/lib/posthog-server";
import { invalidateServerCache } from "@/lib/server-cache";
import type { PlanType } from "@/lib/stripe";
import { validateDiscountCode, incrementDiscountRedemption } from "@/services/monetization.service";
import { clearEntitlements } from "@/services/entitlement.service";
import {
  polarFetch,
  mapPolarStatus,
  polarSubscriptionPriceId,
  type PolarOrderData,
  type PolarSubscriptionData,
  type PolarWebhookEvent,
} from "@/lib/polar";

/**
 * Polar (merchant of record) replaces Paddle for customer checkout and subscription
 * provisioning. Server-side only: `POLAR_ACCESS_TOKEN` (organization access token) talks to
 * api.polar.sh (or sandbox-api.polar.sh when POLAR_ENV=sandbox). Prices are env-driven
 * (POLAR_PRICE_* in lib/plan-config.ts), created by scripts/setup-polar-catalog.mjs.
 * Yearly checkouts carry a 7-day trial (trial_interval at checkout creation), so a fresh
 * subscription arrives `trialing`, stored as TRIALING with full plan access.
 *
 * The Stripe-era admin tools in monetization/support services are untouched by this change
 * and now operate only on legacy Stripe rows.
 */

export function getPolarPriceId(plan: PlanType, interval: "monthly" | "yearly"): string | null {
  const config = PLANS[plan];
  return interval === "yearly" ? config.polarYearlyPriceId : config.polarPriceId;
}

export function planForPolarPriceId(priceId: string): PlanType | null {
  for (const [plan, config] of Object.entries(PLANS) as [PlanType, (typeof PLANS)[PlanType]][]) {
    if (config.polarPriceId === priceId || config.polarYearlyPriceId === priceId) return plan;
  }
  return null;
}

export async function getSubscription(userId: string) {
  // Billing only needs the current plan/period — selecting the narrow shape keeps the query
  // (and cached payload) small; the old `include: { payments: true }` pulled every invoice row.
  return prisma.subscription.findFirst({
    where: { userId },
    select: {
      id: true,
      plan: true,
      status: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
      polarCustomerId: true,
      polarSubscriptionId: true,
      polarPriceId: true,
      discountCode: true,
    },
  });
}

async function ensureSubscriptionRow(userId: string) {
  let subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription) {
    // A checkout attempt alone must not grant a paid plan: default to FREE (the webhook
    // upgrades the row when Polar actually provisions a subscription).
    subscription = await prisma.subscription.create({
      data: { userId, plan: "FREE", status: "ACTIVE" },
    });
  }
  return subscription;
}

/** Polar discount codes must exist in Polar too; resolve our code to a Polar discount id. */
async function findPolarDiscountId(code: string): Promise<string> {
  const res = await polarFetch<{ items?: Array<{ id: string; code?: string }> }>("/discounts/?limit=100", {
    method: "GET",
  });
  const found = (res.items ?? []).find((d) => d.code === code);
  if (!found) throw new Error("Invalid discount code");
  return found.id;
}

/** Creates a hosted Polar checkout for the chosen price and returns its URL. The customer
 *  is linked by `external_customer_id` (our user id) — Polar creates/finds the customer, and
 *  the subscription webhook carries the same id back for provisioning. Discount codes are
 *  validated against our database, then resolved to a Polar discount id (codes must exist
 *  in Polar for the discount to apply). Yearly checkouts start a 7-day trial. */
export async function createPolarCheckout(
  userId: string,
  plan: PlanType,
  interval: "monthly" | "yearly",
  discountCode?: string
) {
  const priceId = getPolarPriceId(plan, interval);
  if (!priceId) {
    throw new Error(
      interval === "yearly"
        ? "Yearly billing isn't configured for this plan yet — please choose monthly."
        : "Checkout isn't configured for this plan yet — please contact support."
    );
  }

  let appliedDiscountCode: string | undefined;
  let discountId: string | undefined;
  if (discountCode) {
    const result = await validateDiscountCode(discountCode, plan);
    if (!result.valid || !result.discount) {
      throw new Error(result.error ?? "Invalid discount code");
    }
    appliedDiscountCode = result.discount.code;
    discountId = await findPolarDiscountId(appliedDiscountCode);
  }

  await ensureSubscriptionRow(userId);

  const successUrl = `${process.env.NEXTAUTH_URL ?? "https://accoraacademy.com"}/settings/billing?polar=success`;
  const checkout = await polarFetch<{ id: string; url?: string }>("/checkouts/", {
    method: "POST",
    body: JSON.stringify({
      product_price_id: priceId,
      external_customer_id: userId,
      success_url: successUrl,
      metadata: { userId, plan, interval, ...(appliedDiscountCode ? { discountCode: appliedDiscountCode } : {}) },
      ...(interval === "yearly" ? { trial_interval: "day", trial_interval_count: 7 } : {}),
      ...(discountId ? { discount_id: discountId } : {}),
    }),
  });

  return { checkoutId: checkout.id, checkoutUrl: checkout.url ?? null };
}

/** Cancels at the end of the current billing period. The webhook's subscription.updated
 *  (cancel_at_period_end) confirms the state; access continues until currentPeriodEnd. */
export async function cancelPolarSubscription(userId: string) {
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription?.polarSubscriptionId) {
    throw new Error("No active subscription found");
  }

  await polarFetch(`/subscriptions/${subscription.polarSubscriptionId}`, {
    method: "PATCH",
    body: JSON.stringify({ cancel_at_period_end: true }),
  });

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { cancelAtPeriodEnd: true },
  });
  invalidateServerCache(`subscription:${subscription.userId}`);

  return { canceledAtPeriodEnd: true };
}

// ---------- Webhook provisioning ----------

function metadataString(data: PolarSubscriptionData | PolarOrderData, key: string): string | undefined {
  const value = data.metadata?.[key];
  return typeof value === "string" && value ? value : undefined;
}

async function resolveUserIdForPolar(
  customerId: string | undefined,
  polarSubscriptionId: string | undefined,
  externalUserId?: string
): Promise<string | null> {
  if (externalUserId) return externalUserId;
  if (polarSubscriptionId) {
    const bySub = await prisma.subscription.findFirst({
      where: { polarSubscriptionId },
      select: { userId: true },
    });
    if (bySub) return bySub.userId;
  }
  if (customerId) {
    const byCustomer = await prisma.subscription.findFirst({
      where: { polarCustomerId: customerId },
      select: { userId: true },
    });
    if (byCustomer) return byCustomer.userId;
  }
  return null;
}

async function syncPolarSubscription(data: PolarSubscriptionData) {
  const polarSubscriptionId = data.id;
  const priceId = polarSubscriptionPriceId(data);
  if (!polarSubscriptionId || !priceId) {
    // Never skip silently: an unprovisioned paid subscription looks exactly like "checkout
    // succeeded but the page did not update", and this branch is where that hides.
    logger.warn("Polar webhook: subscription payload missing id/price, skipping provision", {
      polarSubscriptionId,
      priceId,
      status: data.status,
    });
    return;
  }

  const metadataPlan = metadataString(data, "plan");
  const plan =
    (metadataPlan && metadataPlan in PLANS ? (metadataPlan as PlanType) : null) ??
    planForPolarPriceId(priceId);
  if (!plan) {
    logger.warn("Polar webhook: unknown price id, skipping provision", { priceId });
    return;
  }

  const userId = await resolveUserIdForPolar(
    data.customer_id,
    polarSubscriptionId,
    metadataString(data, "userId") ?? data.customer_external_id ?? data.customer?.external_id ?? undefined
  );
  if (!userId) {
    logger.warn("Polar webhook: cannot resolve user for subscription", { polarSubscriptionId });
    return;
  }

  const status = mapPolarStatus(data.status);
  const canceled = status === "CANCELED";
  const newPlan: PlanType = canceled ? "FREE" : plan;

  const existing =
    (await prisma.subscription.findFirst({ where: { polarSubscriptionId } })) ??
    (await prisma.subscription.findFirst({ where: { userId } }));

  const fields = {
    polarCustomerId: data.customer_id ?? existing?.polarCustomerId ?? null,
    polarSubscriptionId,
    polarPriceId: priceId,
    plan: newPlan,
    status,
    currentPeriodStart: data.current_period_start
      ? new Date(data.current_period_start)
      : existing?.currentPeriodStart ?? null,
    currentPeriodEnd: data.current_period_end
      ? new Date(data.current_period_end)
      : existing?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: !canceled && data.cancel_at_period_end === true,
  };

  if (existing) {
    const planChanged = existing.plan !== newPlan;
    await prisma.subscription.update({ where: { id: existing.id }, data: fields });
    if (planChanged) await clearEntitlements(userId);
  } else {
    await prisma.subscription.create({ data: { userId, ...fields } });
  }

  if ((status === "ACTIVE" || status === "TRIALING") && (!existing || existing.plan !== newPlan)) {
    await captureServerEvent(userId, "subscription started", {
      plan: newPlan,
      price_id: priceId,
      plan_changed: !!existing,
    });
  }

  invalidateServerCache(`dashboard:${userId}`);
  invalidateServerCache(`progress:${userId}`);
  invalidateServerCache(`exams-summary:${userId}`);
  invalidateServerCache(`subscription:${userId}`);
}

/** Fetches a subscription straight from Polar and syncs it into our row. Used as a fallback
 *  when an order completes but no subscription row exists yet — e.g. a subscription webhook
 *  delivery was lost. Also used by one-off backfills, so there is exactly one provisioning
 *  implementation. */
export async function syncPolarSubscriptionFromApi(polarSubscriptionId: string) {
  const subscription = await polarFetch<PolarSubscriptionData>(`/subscriptions/${polarSubscriptionId}`, {
    method: "GET",
  });
  await syncPolarSubscription(subscription);
}

async function recordPolarOrder(data: PolarOrderData) {
  const orderId = data.id;
  if (!orderId) return;
  if (await prisma.payment.findUnique({ where: { polarOrderId: orderId } })) return;

  const userId = await resolveUserIdForPolar(
    data.customer_id,
    data.subscription_id ?? undefined,
    metadataString(data, "userId") ?? data.customer_external_id ?? data.customer?.external_id ?? undefined
  );
  if (!userId) {
    logger.warn("Polar webhook: cannot resolve user for order", { orderId });
    return;
  }

  const subscription = data.subscription_id
    ? await prisma.subscription.findFirst({ where: { polarSubscriptionId: data.subscription_id } })
    : await prisma.subscription.findFirst({ where: { userId } });

  const paid = data.paid === true || data.status === "paid";
  await prisma.payment.create({
    data: {
      userId,
      subscriptionId: subscription?.id ?? null,
      polarOrderId: orderId,
      polarCheckoutId: data.checkout_id ?? null,
      amount: typeof data.total_amount === "number" ? data.total_amount : 0,
      currency: (data.currency ?? "usd").toLowerCase(),
      status: paid ? "SUCCEEDED" : "FAILED",
      description: `Polar payment for ${subscription?.plan ?? metadataString(data, "plan") ?? ""} plan`,
    },
  });

  if (paid) {
    await captureServerEvent(userId, "subscription payment succeeded", {
      plan: subscription?.plan ?? metadataString(data, "plan") ?? null,
      amount_cents: typeof data.total_amount === "number" ? data.total_amount : null,
      currency: (data.currency ?? "usd").toLowerCase(),
    });
  }

  if (paid && metadataString(data, "discountCode")) {
    await incrementDiscountRedemption(metadataString(data, "discountCode")!).catch(() => undefined);
  }
}

export async function handlePolarWebhookEvent(event: PolarWebhookEvent) {
  try {
    if (event.type.startsWith("subscription.")) {
      await syncPolarSubscription(event.data as PolarSubscriptionData);
    } else if (event.type === "order.created") {
      const data = event.data as PolarOrderData;
      // Provision first (when the order references a subscription we have not synced),
      // so the payment row links to the subscription and the plan upgrades even if a
      // subscription.* webhook delivery was lost. Both steps are idempotent, so a Polar
      // redelivery after a failure here converges instead of duplicating rows.
      if (data.subscription_id) {
        const synced = await prisma.subscription.findFirst({
          where: { polarSubscriptionId: data.subscription_id },
          select: { id: true },
        });
        if (!synced) await syncPolarSubscriptionFromApi(data.subscription_id);
      }
      await recordPolarOrder(data);
    }
    // All other event types are acknowledged and ignored.
  } catch (error) {
    logger.error("Polar webhook error", error as Error, { eventType: event.type });
    throw error;
  }
}
