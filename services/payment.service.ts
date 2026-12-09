import { PLANS } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { invalidateServerCache } from "@/lib/server-cache";
import type { PlanType } from "@/lib/stripe";
import { validateDiscountCode, incrementDiscountRedemption } from "@/services/monetization.service";
import { clearEntitlements } from "@/services/entitlement.service";

/**
 * Paddle (merchant of record) replaces Stripe for customer checkout and subscription
 * provisioning. Sandbox keys (`pdl_sdbx_...`) talk to sandbox-api.paddle.com; live keys to
 * api.paddle.com — override with PADDLE_API_BASE if ever needed. Prices carry a 7-day trial
 * (configured in the catalog script, scripts/setup-paddle-catalog.mjs), so a fresh subscription
 * arrives with status `trialing`, which we store as TRIALING with full plan access until the
 * trial/billing period ends.
 *
 * The Stripe-era admin tools in monetization/support services are untouched by this change and
 * now operate only on legacy Stripe rows.
 */

function paddleBaseUrl(): string {
  if (process.env.PADDLE_API_BASE) return process.env.PADDLE_API_BASE.replace(/\/$/, "");
  const key = process.env.PADDLE_API_KEY ?? "";
  // Sandbox keys look like `pdl_sdbx_apikey_...` (older ones `test_...`); live keys never do.
  return key.includes("sdbx") || key.startsWith("test_")
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
}

async function paddleFetch<T>(path: string, init: RequestInit): Promise<T> {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) throw new Error("Paddle isn't configured yet (missing PADDLE_API_KEY)");

  const res = await fetch(`${paddleBaseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const body = (await res.json().catch(() => null)) as { data?: T; error?: { message?: string; detail?: string } } | null;
  if (!res.ok) {
    throw new Error(`Paddle API ${init.method ?? "GET"} ${path} failed (${res.status}): ${body?.error?.detail ?? body?.error?.message ?? "unknown error"}`);
  }
  return body?.data as T;
}

export function getPaddlePriceId(plan: PlanType, interval: "monthly" | "yearly"): string | null {
  const config = PLANS[plan];
  return interval === "yearly" ? config.paddleYearlyPriceId : config.paddlePriceId;
}

export function planForPaddlePriceId(priceId: string): PlanType | null {
  for (const [plan, config] of Object.entries(PLANS) as [PlanType, (typeof PLANS)[PlanType]][]) {
    if (config.paddlePriceId === priceId || config.paddleYearlyPriceId === priceId) return plan;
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
      paddleCustomerId: true,
      paddleSubscriptionId: true,
      paddlePriceId: true,
      discountCode: true,
    },
  });
}

async function createPaddleCustomer(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const customer = await paddleFetch<{ id: string }>("/customers", {
    method: "POST",
    body: JSON.stringify({
      email: user?.email || undefined,
      name: user?.name || undefined,
      custom_data: { userId },
    }),
  });
  return customer.id;
}

async function ensurePaddleCustomer(userId: string): Promise<{ subscriptionId: string; customerId: string }> {
  let subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription) {
    // A checkout attempt alone must not grant a paid plan: default to FREE (the webhook
    // upgrades the row when Paddle actually provisions a subscription).
    subscription = await prisma.subscription.create({
      data: { userId, plan: "FREE", status: "ACTIVE" },
    });
  }

  if (!subscription.paddleCustomerId) {
    const customerId = await createPaddleCustomer(userId);
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { paddleCustomerId: customerId },
    });
    subscription.paddleCustomerId = customerId;
  } else {
    // Customer IDs are scoped to their Paddle environment: an ID minted in sandbox does not
    // exist in live (and vice versa). After the sandbox→live secret swap, checkout would fail
    // with a phantom customer. Validate against the CURRENT account; on a 404, recreate the
    // customer here and reset the stale cross-environment subscription fields to FREE (the
    // webhook re-provisions them when a real subscription is created in this environment).
    // Non-404 failures (network/transient) keep the stored ID and let transaction creation
    // surface the real error.
    let staleCustomer = false;
    try {
      await paddleFetch(`/customers/${subscription.paddleCustomerId}`, { method: "GET" });
    } catch (error) {
      if (error instanceof Error && error.message.includes("(404)")) {
        staleCustomer = true;
      } else {
        logger.warn("Paddle customer validation failed (keeping stored ID)", {
          userId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    if (staleCustomer) {
      const customerId = await createPaddleCustomer(userId);
      const hadPaidPlan = subscription.plan !== "FREE";
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          paddleCustomerId: customerId,
          paddleSubscriptionId: null,
          paddlePriceId: null,
          plan: "FREE",
          status: "ACTIVE",
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
        },
      });
      subscription.paddleCustomerId = customerId;
      subscription.plan = "FREE";
      if (hadPaidPlan) await clearEntitlements(userId);
      invalidateServerCache(`subscription:${userId}`);
      logger.warn("Recreated Paddle customer after cross-environment 404; stale subscription cleared", {
        userId,
      });
    }
  }

  return { subscriptionId: subscription.id, customerId: subscription.paddleCustomerId };
}

/** Creates a Paddle transaction for the chosen price. The client opens it via Paddle.js
 *  overlay (preferred, keeps the user on-site) or falls back to the hosted checkout URL.
 *  Discount codes are validated against our database and carried in custom_data for redemption
 *  counting; the matching code must also exist in Paddle for the discount to apply at checkout. */
export async function createPaddleCheckout(
  userId: string,
  plan: PlanType,
  interval: "monthly" | "yearly",
  discountCode?: string
) {
  const priceId = getPaddlePriceId(plan, interval);
  if (!priceId) {
    throw new Error(
      interval === "yearly"
        ? "Yearly billing isn't configured for this plan yet — please choose monthly."
        : "Checkout isn't configured for this plan yet — please contact support."
    );
  }

  let appliedDiscountCode: string | undefined;
  if (discountCode) {
    const result = await validateDiscountCode(discountCode, plan);
    if (!result.valid || !result.discount) {
      throw new Error(result.error ?? "Invalid discount code");
    }
    appliedDiscountCode = result.discount.code;
  }

  const { customerId } = await ensurePaddleCustomer(userId);

  const transaction = await paddleFetch<{ id: string; checkout?: { url?: string } | null }>("/transactions", {
    method: "POST",
    body: JSON.stringify({
      customer_id: customerId,
      items: [{ price_id: priceId, quantity: 1 }],
      custom_data: { userId, plan, interval, discountCode: appliedDiscountCode ?? "" },
    }),
  });

  return { transactionId: transaction.id, checkoutUrl: transaction.checkout?.url ?? null, customerId };
}

/** Cancels at the end of the current billing period (the Paddle equivalent of the old Stripe
 *  portal cancel). The webhook's subscription.updated (scheduled_change) confirms the state. */
export async function cancelPaddleSubscription(userId: string) {
  const subscription = await prisma.subscription.findFirst({ where: { userId } });
  if (!subscription?.paddleSubscriptionId) {
    throw new Error("No active subscription found");
  }

  await paddleFetch(`/subscriptions/${subscription.paddleSubscriptionId}/cancel`, {
    method: "PATCH",
    body: JSON.stringify({ effective_from: "next_billing_period" }),
  });

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { cancelAtPeriodEnd: true },
  });
  invalidateServerCache(`subscription:${subscription.userId}`);

  return { canceledAtPeriodEnd: true };
}

// ---------- Webhook provisioning ----------

interface PaddleSubscriptionData {
  id?: string;
  status?: string;
  customer_id?: string;
  // Paddle's Subscription object carries `items` as a PLAIN ARRAY of line items, each with a
  // `price` object (verified against GET /subscriptions and the webhook payload shape). Some
  // Paddle example payloads wrap it as `{ data: [...] }`; accept both. Reading only
  // `items.data[0]` was the bug that silently skipped provisioning: priceId came back
  // undefined and syncPaddleSubscription returned without touching the row — the transaction
  // payment was recorded, but the plan stayed FREE (observed live on the first sandbox trial).
  items?: { price?: { id?: string } }[] | { data?: { price?: { id?: string } }[] };
  current_billing_period?: { starts_at?: string; ends_at?: string } | null;
  scheduled_change?: { action?: string; effective_at?: string } | null;
  custom_data?: Record<string, string> | null;
}

function paddleSubscriptionPriceId(data: PaddleSubscriptionData): string | undefined {
  const first = Array.isArray(data.items) ? data.items[0] : data.items?.data?.[0];
  return first?.price?.id;
}

interface PaddleTransactionData {
  id?: string;
  customer_id?: string;
  subscription_id?: string | null;
  custom_data?: Record<string, string> | null;
  details?: { totals?: { total?: string; currency_code?: string } };
}

export interface PaddleWebhookEvent {
  event_type: string;
  data: PaddleSubscriptionData | PaddleTransactionData;
}

function mapPaddleStatus(status: string | undefined): "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED" | "INCOMPLETE" {
  switch (status) {
    case "trialing":
      return "TRIALING";
    case "active":
      return "ACTIVE";
    case "past_due":
      return "PAST_DUE";
    case "canceled":
      return "CANCELED";
    default:
      return "INCOMPLETE";
  }
}

async function resolveUserIdForPaddle(
  customerId: string | undefined,
  paddleSubscriptionId: string | undefined,
  customUserId?: string
): Promise<string | null> {
  if (customUserId) return customUserId;
  if (paddleSubscriptionId) {
    const bySub = await prisma.subscription.findFirst({
      where: { paddleSubscriptionId },
      select: { userId: true },
    });
    if (bySub) return bySub.userId;
  }
  if (customerId) {
    const byCustomer = await prisma.subscription.findFirst({
      where: { paddleCustomerId: customerId },
      select: { userId: true },
    });
    if (byCustomer) return byCustomer.userId;
  }
  return null;
}

async function syncPaddleSubscription(data: PaddleSubscriptionData) {
  const paddleSubscriptionId = data.id;
  const priceId = paddleSubscriptionPriceId(data);
  if (!paddleSubscriptionId || !priceId) {
    // Never skip silently: an unprovisioned paid subscription looks exactly like "checkout
    // succeeded but the page did not update", and this branch is where that hides.
    logger.warn("Paddle webhook: subscription payload missing id/price, skipping provision", {
      paddleSubscriptionId,
      priceId,
      status: data.status,
    });
    return;
  }

  const plan = planForPaddlePriceId(priceId);
  if (!plan) {
    logger.warn("Paddle webhook: unknown price id, skipping provision", { priceId });
    return;
  }

  const userId = await resolveUserIdForPaddle(data.customer_id, paddleSubscriptionId, data.custom_data?.userId);
  if (!userId) {
    logger.warn("Paddle webhook: cannot resolve user for subscription", { paddleSubscriptionId });
    return;
  }

  const status = mapPaddleStatus(data.status);
  const canceled = status === "CANCELED";
  const newPlan: PlanType = canceled ? "FREE" : plan;

  const existing =
    (await prisma.subscription.findFirst({ where: { paddleSubscriptionId } })) ??
    (await prisma.subscription.findFirst({ where: { userId } }));

  const fields = {
    paddleCustomerId: data.customer_id ?? existing?.paddleCustomerId ?? null,
    paddleSubscriptionId,
    paddlePriceId: priceId,
    plan: newPlan,
    status,
    currentPeriodStart: data.current_billing_period?.starts_at
      ? new Date(data.current_billing_period.starts_at)
      : existing?.currentPeriodStart ?? null,
    currentPeriodEnd: data.current_billing_period?.ends_at
      ? new Date(data.current_billing_period.ends_at)
      : existing?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: !canceled && data.scheduled_change?.action === "cancel",
  };

  if (existing) {
    const planChanged = existing.plan !== newPlan;
    await prisma.subscription.update({ where: { id: existing.id }, data: fields });
    if (planChanged) await clearEntitlements(userId);
  } else {
    await prisma.subscription.create({ data: { userId, ...fields } });
  }

  invalidateServerCache(`dashboard:${userId}`);
  invalidateServerCache(`progress:${userId}`);
  invalidateServerCache(`exams-summary:${userId}`);
  invalidateServerCache(`subscription:${userId}`);
}

/** Fetches a subscription straight from Paddle and syncs it into our row. Used as a fallback
 *  when a transaction completes but no subscription row exists yet — e.g. the webhook
 *  destination filters out `subscription.*` events, or a `subscription.created` delivery was
 *  lost. Also used by one-off backfills, so there is exactly one provisioning implementation. */
export async function syncPaddleSubscriptionFromApi(paddleSubscriptionId: string) {
  const subscription = await paddleFetch<PaddleSubscriptionData>(`/subscriptions/${paddleSubscriptionId}`, {
    method: "GET",
  });
  await syncPaddleSubscription(subscription);
}

async function recordPaddleTransaction(data: PaddleTransactionData, status: "SUCCEEDED" | "FAILED") {
  const transactionId = data.id;
  if (!transactionId) return;
  if (await prisma.payment.findUnique({ where: { paddleTransactionId: transactionId } })) return;

  const userId = await resolveUserIdForPaddle(
    data.customer_id,
    data.subscription_id ?? undefined,
    data.custom_data?.userId
  );
  if (!userId) {
    logger.warn("Paddle webhook: cannot resolve user for transaction", { transactionId });
    return;
  }

  const subscription = data.subscription_id
    ? await prisma.subscription.findFirst({ where: { paddleSubscriptionId: data.subscription_id } })
    : await prisma.subscription.findFirst({ where: { userId } });

  const totalMinor = Number.parseInt(data.details?.totals?.total ?? "0", 10);

  await prisma.payment.create({
    data: {
      userId,
      subscriptionId: subscription?.id ?? null,
      paddleTransactionId: transactionId,
      amount: Number.isFinite(totalMinor) ? totalMinor : 0,
      currency: (data.details?.totals?.currency_code ?? "usd").toLowerCase(),
      status,
      description: `Paddle payment for ${subscription?.plan ?? data.custom_data?.plan ?? ""} plan`,
    },
  });

  if (status === "SUCCEEDED" && data.custom_data?.discountCode) {
    await incrementDiscountRedemption(data.custom_data.discountCode).catch(() => undefined);
  }
}

export async function handlePaddleWebhookEvent(event: PaddleWebhookEvent) {
  try {
    if (event.event_type.startsWith("subscription.")) {
      await syncPaddleSubscription(event.data as PaddleSubscriptionData);
    } else if (event.event_type === "transaction.completed" || event.event_type === "transaction.payment_failed") {
      const data = event.data as PaddleTransactionData;
      // Provision first (when the transaction references a subscription we have not synced),
      // so the payment row links to the subscription and the plan upgrades even if the
      // subscription.* webhook events are not being delivered. Both steps are idempotent, so
      // a Paddle redelivery after a failure here converges instead of duplicating rows.
      if (data.subscription_id) {
        const synced = await prisma.subscription.findFirst({
          where: { paddleSubscriptionId: data.subscription_id },
          select: { id: true },
        });
        if (!synced) await syncPaddleSubscriptionFromApi(data.subscription_id);
      }
      await recordPaddleTransaction(data, event.event_type === "transaction.completed" ? "SUCCEEDED" : "FAILED");
    }
    // All other event types are acknowledged and ignored.
  } catch (error) {
    logger.error("Paddle webhook error", error as Error, { eventType: event.event_type });
    throw error;
  }
}
