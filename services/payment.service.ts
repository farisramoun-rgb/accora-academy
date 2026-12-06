import { stripe, PLANS } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { PlanType } from "@/lib/stripe";
import { validateDiscountCode, incrementDiscountRedemption } from "@/services/monetization.service";
import { clearEntitlements } from "@/services/entitlement.service";
import Stripe from "stripe";

export async function getSubscription(userId: string) {
  return prisma.subscription.findFirst({
    where: { userId },
    include: { payments: true },
  });
}

export async function createCheckoutSession(
  userId: string,
  plan: PlanType,
  interval: "monthly" | "yearly",
  discountCode?: string
) {
  const planConfig = PLANS[plan];
  if (!planConfig.stripePriceId) throw new Error("Invalid plan");

  // Yearly billing uses a separate Stripe price; if it isn't configured we must fail loudly
  // rather than silently charge the monthly price for what the customer believes is a year.
  const stripePriceId =
    interval === "yearly"
      ? planConfig.stripeYearlyPriceId ??
        (() => {
          throw new Error("Yearly billing isn't configured for this plan yet — please choose monthly.");
        })()
      : planConfig.stripePriceId;

  let appliedDiscountCode: string | undefined;
  let stripeCouponId: string | undefined;
  if (discountCode) {
    const result = await validateDiscountCode(discountCode, plan);
    if (!result.valid || !result.discount) {
      throw new Error(result.error ?? "Invalid discount code");
    }
    if (!result.discount.stripeCouponId) {
      throw new Error("This discount code could not be applied — it has no linked Stripe coupon");
    }
    appliedDiscountCode = result.discount.code;
    stripeCouponId = result.discount.stripeCouponId;
  }

  let subscription = await prisma.subscription.findFirst({
    where: { userId },
  });

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        userId,
        plan: "STARTER",
        status: "ACTIVE",
      },
    });
  }

  if (!subscription.stripeCustomerId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const customer = await stripe.customers.create({
      email: user?.email || undefined,
      name: user?.name || undefined,
      metadata: { userId },
    });

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { stripeCustomerId: customer.id },
    });

    subscription.stripeCustomerId = customer.id;
  }

  const session = await stripe.checkout.sessions.create({
    customer: subscription.stripeCustomerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [
      {
        price: stripePriceId,
        quantity: 1,
      },
    ],
    discounts: stripeCouponId ? [{ coupon: stripeCouponId }] : undefined,
    success_url: `${process.env.NEXTAUTH_URL}/settings/billing?success=true`,
    cancel_url: `${process.env.NEXTAUTH_URL}/settings/billing?canceled=true`,
    metadata: { userId, plan, discountCode: appliedDiscountCode ?? "" },
    subscription_data: {
      metadata: { userId, plan },
    },
  });

  if (appliedDiscountCode) {
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { discountCode: appliedDiscountCode },
    });
  }

  return session;
}

export async function createPortalSession(userId: string) {
  const subscription = await prisma.subscription.findFirst({
    where: { userId },
  });

  if (!subscription?.stripeCustomerId) {
    throw new Error("No active subscription found");
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: `${process.env.NEXTAUTH_URL}/settings/billing`,
  });

  return session;
}

export async function handleWebhookEvent(event: Stripe.Event) {
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId;
        const plan = session.metadata?.plan as PlanType;
        const discountCode = session.metadata?.discountCode;

        if (userId && plan) {
          const subscription = await prisma.subscription.findFirst({
            where: { userId },
          });

          if (subscription) {
            const planChanged = subscription.plan !== plan;
            await prisma.subscription.update({
              where: { id: subscription.id },
              data: {
                stripeSubscriptionId: session.subscription as string,
                stripePriceId: session.line_items?.data[0]?.price?.id,
                plan,
                status: "ACTIVE",
                currentPeriodStart: new Date(),
                currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              },
            });
            if (planChanged) await clearEntitlements(userId);
          }

          if (discountCode) {
            await incrementDiscountRedemption(discountCode);
          }
        }
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as any;
        const subscriptionId = invoice.subscription as string | undefined;

        if (subscriptionId) {
          const subscription = await prisma.subscription.findFirst({
            where: { stripeSubscriptionId: subscriptionId },
          });

          if (subscription) {
            await prisma.payment.create({
              data: {
                userId: subscription.userId,
                subscriptionId: subscription.id,
                stripePaymentIntentId: (invoice.payment_intent as string) || "",
                amount: invoice.amount_paid,
                currency: invoice.currency || "usd",
                status: "SUCCEEDED",
                description: `Payment for ${subscription.plan} plan`,
              },
            });
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        const deletedSub = event.data.object as Stripe.Subscription;
        const subscription = await prisma.subscription.findFirst({
          where: { stripeSubscriptionId: deletedSub.id },
        });

        if (subscription) {
          await prisma.subscription.update({
            where: { id: subscription.id },
            data: {
              status: "CANCELED",
              plan: "STARTER",
            },
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const failedInvoice = event.data.object as any;
        const subId = failedInvoice.subscription as string | undefined;

        if (subId) {
          const subscription = await prisma.subscription.findFirst({
            where: { stripeSubscriptionId: subId },
          });

          if (subscription) {
            await prisma.subscription.update({
              where: { id: subscription.id },
              data: { status: "PAST_DUE" },
            });

            // Mirrors the invoice.payment_succeeded case below — without this, a failed charge
            // left no Payment row at all, so "failed payment history" had no data source
            // anywhere in the app (confirmed via grep: no code ever wrote status: FAILED before
            // this change).
            await prisma.payment.create({
              data: {
                userId: subscription.userId,
                subscriptionId: subscription.id,
                stripePaymentIntentId: (failedInvoice.payment_intent as string) || "",
                amount: failedInvoice.amount_due,
                currency: failedInvoice.currency || "usd",
                status: "FAILED",
                description: `Failed payment for ${subscription.plan} plan`,
              },
            });
          }
        }
        break;
      }
    }
  } catch (error) {
    logger.error("Webhook error", error as Error, { eventType: event.type });
    throw error;
  }
}
