import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { invalidateServerCache, withServerCache } from "@/lib/server-cache";
import type { Plan, DiscountType, PaymentStatus } from "@prisma/client";

// ---------- Pricing Plans ----------

export async function listPricingPlans() {
  return prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
}

/**
 * Active plans change rarely but are read on every landing/billing render. Cache them briefly
 * (and across isolates via the colo cache) so those pages don't pay a Neon round-trip; admin
 * edits invalidate the key in `updatePricingPlan`.
 */
export async function listActivePricingPlans() {
  return withServerCache("pricing:active", 60_000, () =>
    prisma.pricingPlan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    })
  );
}

export async function updatePricingPlan(
  id: string,
  data: {
    name?: string;
    description?: string | null;
    priceMonthly?: number;
    priceYearly?: number | null;
    features?: string[];
    isActive?: boolean;
    isPopular?: boolean;
    sortOrder?: number;
  }
) {
  const plan = await prisma.pricingPlan.update({ where: { id }, data });
  invalidateServerCache("pricing:");
  return plan;
}

// ---------- Discount Codes ----------

export async function listDiscountCodes() {
  return prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createDiscountCode(input: {
  code: string;
  description?: string;
  discountType: DiscountType;
  value: number;
  appliesToPlans?: Plan[];
  maxRedemptions?: number;
  expiresAt?: Date;
  createdById: string;
}) {
  const code = input.code.trim().toUpperCase();
  if (!code) throw new Error("Code is required");
  if (input.discountType === "PERCENT" && (input.value < 1 || input.value > 100)) {
    throw new Error("Percent discounts must be between 1 and 100");
  }
  if (input.discountType === "FIXED" && input.value < 1) {
    throw new Error("Fixed discount must be a positive amount (cents)");
  }

  const existing = await prisma.discountCode.findUnique({ where: { code } });
  if (existing) throw new Error("A discount code with this code already exists");

  // Mirror the code as a real Stripe coupon so it can actually be applied at checkout.
  let stripeCouponId: string | undefined;
  try {
    const coupon = await stripe.coupons.create({
      name: code,
      percent_off: input.discountType === "PERCENT" ? input.value : undefined,
      amount_off: input.discountType === "FIXED" ? input.value : undefined,
      currency: input.discountType === "FIXED" ? "usd" : undefined,
      duration: "once",
      max_redemptions: input.maxRedemptions,
      redeem_by: input.expiresAt ? Math.floor(input.expiresAt.getTime() / 1000) : undefined,
    });
    stripeCouponId = coupon.id;
  } catch (error) {
    logger.error("Stripe coupon creation failed; saving discount code as local-only", error as Error, { code });
  }

  return prisma.discountCode.create({
    data: {
      code,
      description: input.description,
      discountType: input.discountType,
      value: input.value,
      appliesToPlans: input.appliesToPlans ?? undefined,
      maxRedemptions: input.maxRedemptions,
      expiresAt: input.expiresAt,
      stripeCouponId,
      createdById: input.createdById,
    },
  });
}

export async function updateDiscountCode(
  id: string,
  data: { isActive?: boolean; expiresAt?: Date | null; maxRedemptions?: number | null; description?: string }
) {
  return prisma.discountCode.update({ where: { id }, data });
}

export async function deleteDiscountCode(id: string) {
  const code = await prisma.discountCode.findUnique({ where: { id } });
  if (code?.stripeCouponId) {
    try {
      await stripe.coupons.del(code.stripeCouponId);
    } catch (error) {
      logger.error("Stripe coupon deletion failed", error as Error, { id });
    }
  }
  return prisma.discountCode.delete({ where: { id } });
}

export interface DiscountValidationResult {
  valid: boolean;
  error?: string;
  discount?: Awaited<ReturnType<typeof prisma.discountCode.findUnique>>;
}

export async function validateDiscountCode(code: string, plan: Plan): Promise<DiscountValidationResult> {
  const discount = await prisma.discountCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!discount) return { valid: false, error: "Invalid discount code" };
  if (!discount.isActive) return { valid: false, error: "This discount code is no longer active" };
  if (discount.expiresAt && discount.expiresAt < new Date()) {
    return { valid: false, error: "This discount code has expired" };
  }
  if (discount.maxRedemptions !== null && discount.redemptionCount >= discount.maxRedemptions) {
    return { valid: false, error: "This discount code has reached its redemption limit" };
  }
  const appliesTo = discount.appliesToPlans as Plan[] | null;
  if (appliesTo && appliesTo.length > 0 && !appliesTo.includes(plan)) {
    return { valid: false, error: "This discount code does not apply to the selected plan" };
  }
  return { valid: true, discount };
}

export async function incrementDiscountRedemption(code: string) {
  await prisma.discountCode.updateMany({
    where: { code: code.trim().toUpperCase() },
    data: { redemptionCount: { increment: 1 } },
  });
}

// ---------- Refunds ----------

export async function listPayments(filters: { status?: string; search?: string } = {}) {
  return prisma.payment.findMany({
    where: {
      status: filters.status ? (filters.status as PaymentStatus) : undefined,
      user: filters.search
        ? {
            OR: [
              { email: { contains: filters.search, mode: "insensitive" } },
              { name: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : undefined,
    },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function refundPayment(paymentId: string, reason: string | undefined) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new Error("Payment not found");
  if (payment.status === "REFUNDED") throw new Error("Payment is already refunded");
  if (!payment.stripePaymentIntentId) {
    throw new Error("This payment has no associated Stripe payment intent and cannot be refunded automatically");
  }

  const refund = await stripe.refunds.create({
    payment_intent: payment.stripePaymentIntentId,
    reason: "requested_by_customer",
  });

  return prisma.payment.update({
    where: { id: paymentId },
    data: {
      status: "REFUNDED",
      stripeRefundId: refund.id,
      refundReason: reason,
      refundedAt: new Date(),
    },
  });
}

// ---------- Integrations ----------

export function getIntegrationStatus() {
  const mask = (v: string | undefined) => (v ? `${v.slice(0, 6)}${"•".repeat(Math.max(0, v.length - 10))}${v.slice(-4)}` : null);
  return {
    stripe: {
      secretKeyConfigured: !!process.env.STRIPE_SECRET_KEY,
      secretKeyPreview: mask(process.env.STRIPE_SECRET_KEY),
      webhookSecretConfigured: !!process.env.STRIPE_WEBHOOK_SECRET,
      proPriceIdConfigured: !!process.env.STRIPE_PRO_PRICE_ID,
      elitePriceIdConfigured: !!process.env.STRIPE_ELITE_PRICE_ID,
      unlimitedPriceIdConfigured: !!process.env.STRIPE_UNLIMITED_PRICE_ID,
    },
    email: {
      resendConfigured: !!process.env.RESEND_API_KEY,
      resendKeyPreview: mask(process.env.RESEND_API_KEY),
    },
  };
}
