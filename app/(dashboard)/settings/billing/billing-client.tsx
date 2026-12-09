"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Check, CreditCard, Tag, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { EntitlementPicker } from "@/components/study/entitlement-picker";
import { cancelSubscription } from "@/actions/account";
import { openPaddleCheckout } from "@/lib/paddle-checkout";

export interface BillingPlan {
  id: string;
  planKey: string;
  name: string;
  priceMonthly: number;
  /** cents; yearly charge (kept equal to the Paddle yearly price — 10× monthly) */
  priceYearly: number | null;
  features: string[];
  isPopular: boolean;
}

type BillingInterval = "monthly" | "yearly";

function yearlyDiscountPercent(plan: BillingPlan): number | null {
  if (!plan.priceYearly || plan.priceMonthly === 0) return null;
  const discount = Math.round((1 - plan.priceYearly / (plan.priceMonthly * 12)) * 100);
  return discount > 0 ? discount : null;
}

interface SubscriptionInfo {
  plan: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  paddleCustomerId?: string | null;
}

const PLAN_TONE: Record<string, string> = {
  FREE: "bg-muted text-muted-foreground",
  STARTER: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  PRO: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  ELITE: "bg-amber-500/15 text-amber-600 dark:text-amber-500",
  UNLIMITED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export function BillingClient({ initialPlans }: { initialPlans: BillingPlan[] }) {
  // Plans are baked into the page (see page.tsx) so this section paints immediately; only the
  // per-user subscription has to wait for /api/subscription.
  const plans = initialPlans;
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [subscriptionLoaded, setSubscriptionLoaded] = useState(false);
  const [currentPlan, setCurrentPlan] = useState("FREE");
  const [pendingPlan, setPendingPlan] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  const [interval, setInterval] = useState<BillingInterval>("monthly");

  const yearlySupported = (plan: BillingPlan) =>
    plan.planKey !== "FREE" && plan.priceYearly !== null && plan.priceYearly > 0;
  const anyYearly = plans.some(yearlySupported);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/subscription")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SubscriptionInfo | null) => {
        if (cancelled) return;
        setSubscription(data);
        if (data?.plan) setCurrentPlan(data.plan);
      })
      .catch(() => {
        // Keep the FREE default; the upgrade flow still works.
      })
      .finally(() => {
        if (!cancelled) setSubscriptionLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "true") {
      toast.success("Thanks! Your plan activates within a few seconds.");
    } else if (params.get("canceled") === "true") {
      toast.info("Checkout was canceled.");
    }
  }, []);

  const isPaidPlan = subscriptionLoaded && currentPlan !== "FREE";

  const handleCancelSubscription = async () => {
    if (!window.confirm("Cancel your subscription at the end of the current billing period? You'll keep full access until then.")) {
      return;
    }
    setCancelling(true);
    try {
      const result = await cancelSubscription();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setSubscription((prev) => (prev ? { ...prev, cancelAtPeriodEnd: true } : prev));
      toast.success("Your subscription will cancel at the end of the current period.");
    } catch {
      toast.error("Could not cancel the subscription. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  const handleSubscribe = async (plan: string, billingInterval: BillingInterval) => {
    setPendingPlan(plan);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval: billingInterval, discountCode: discountCode.trim() || undefined }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Something went wrong. Please try again.");
        return;
      }

      if (data.transactionId || data.url) {
        // pwCustomer: prefer the fresh ID from checkout creation, else the subscription's.
        await openPaddleCheckout(
          data.transactionId,
          data.url,
          data.paddleCustomerId ?? subscription?.paddleCustomerId ?? undefined
        );
        return;
      }

      if (data.downgraded) {
        setCurrentPlan(data.plan ?? plan);
        setSubscription((prev) => (prev ? { ...prev, plan: data.plan ?? plan } : prev));
        const planName = plans.find((p) => p.planKey === (data.plan ?? plan))?.name ?? plan;
        toast.success(`You're now on the ${planName} plan.`);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong. Please try again."
      );
    } finally {
      setPendingPlan(null);
    }
  };

  const currentPlanName = plans.find((p) => p.planKey === currentPlan)?.name ?? currentPlan;
  const status = subscription?.status ?? "ACTIVE";

  return (
    <div className="space-y-6">
      <PageHeader title="Billing" description="Your plan, payment methods, and invoices." />

      {/* Current subscription */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-primary" />
            Current Subscription
          </CardTitle>
          <CardDescription>Your plan and renewal details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!subscriptionLoaded ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading subscription">
              <div className="h-6 w-40 animate-pulse rounded-full bg-muted" />
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
                <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
                <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", PLAN_TONE[currentPlan] ?? PLAN_TONE.FREE)}>
                  {currentPlanName}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    status === "ACTIVE"
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-500",
                  )}
                >
                  {status.toLowerCase()}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">
                    {subscription?.cancelAtPeriodEnd ? "Access ends" : "Next renewal"}
                  </p>
                  <p className="mt-1 font-semibold">{formatDate(subscription?.currentPeriodEnd ?? null)}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">Auto-renewal</p>
                  <p className="mt-1 font-semibold">{subscription?.cancelAtPeriodEnd ? "Off" : "On"}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">Payment method</p>
                  <p className="mt-1 font-semibold">
                    {isPaidPlan ? "Managed by Paddle" : "None required"}
                  </p>
                </div>
              </div>

              {isPaidPlan && (
                <div className="flex flex-wrap items-center gap-3">
                  {subscription?.cancelAtPeriodEnd ? (
                    <p className="text-sm text-muted-foreground">
                      Your subscription is set to cancel when the current period ends (
                      {formatDate(subscription.currentPeriodEnd ?? null)}). You keep full access until then.
                    </p>
                  ) : (
                    <>
                      <Button variant="outline" size="sm" onClick={handleCancelSubscription} disabled={cancelling}>
                        {cancelling ? "Cancelling..." : "Cancel subscription"}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Payments are handled by Paddle — cancel anytime; you keep full access until{" "}
                        {formatDate(subscription?.currentPeriodEnd ?? null)}.
                      </p>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Plans */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Plans</h2>
            <p className="text-sm text-muted-foreground">Upgrade, downgrade, or switch — checkout is handled securely by Paddle.</p>
          </div>
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Discount code"
              className="w-40"
              value={discountCode}
              onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
            />
          </div>
        </div>

        {anyYearly && (
          <div className="flex justify-center" role="group" aria-label="Billing interval">
            <div className="inline-flex rounded-full border bg-card p-1 shadow-sm">
              {(["monthly", "yearly"] as BillingInterval[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={interval === value}
                  onClick={() => setInterval(value)}
                  className={cn(
                    "inline-flex items-center rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-colors",
                    interval === value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className={cn(
            "grid gap-6 sm:grid-cols-2",
            plans.length >= 5 ? "lg:grid-cols-5" : plans.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          )}
        >
          {plans.map((plan) => {
            const isCurrent = subscriptionLoaded && currentPlan === plan.planKey;
            const showYearly = interval === "yearly" && yearlySupported(plan);
            const discount = yearlyDiscountPercent(plan);
            return (
              // Badge lives in this wrapper, not inside <Card>, because Card has overflow-hidden
              // (for its own rounded corners) which would clip a badge positioned to hang above it.
              <div key={plan.id} className="relative">
                {plan.isPopular && !isCurrent && (
                  <div className="absolute -top-3 left-1/2 z-10 -translate-x-1/2">
                    <Badge>Most Popular</Badge>
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 z-10 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground">Your Plan</Badge>
                  </div>
                )}
                <Card
                  className={cn(
                    "flex h-full flex-col",
                    isCurrent ? "border-2 border-primary shadow-lg" : plan.isPopular ? "border-primary" : "",
                  )}
                >
                  <CardHeader>
                    <CardTitle>{plan.name}</CardTitle>
                    <CardDescription>
                      <span className="text-3xl font-bold text-foreground">
                        {showYearly && plan.priceYearly
                          ? `$${(plan.priceYearly / 100).toFixed(0)}`
                          : `$${(plan.priceMonthly / 100).toFixed(0)}`}
                      </span>
                      {showYearly ? "/year" : "/month"}
                      {showYearly && plan.priceYearly ? (
                        <span className="mt-1 block text-xs">
                          ${Math.round(plan.priceYearly / 1200)}/month equivalent
                          {discount ? ` · save ${discount}%` : ""}
                        </span>
                      ) : null}
                      {plan.planKey !== "FREE" && (
                        <span className="mt-1 block text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          7-day free trial
                        </span>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col space-y-4">
                    <ul className="space-y-2">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-sm">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-auto w-full"
                      variant={isCurrent || plan.isPopular ? "default" : "outline"}
                      disabled={isCurrent || pendingPlan !== null || !subscriptionLoaded}
                      onClick={() =>
                        handleSubscribe(plan.planKey, showYearly ? "yearly" : "monthly")
                      }
                    >
                      {isCurrent
                        ? "Current Plan"
                        : pendingPlan === plan.planKey
                        ? "Loading..."
                        : !subscriptionLoaded
                        ? "Loading..."
                        : plan.priceMonthly === 0
                        ? "Downgrade to Free"
                        : currentPlan === "FREE"
                        ? "Upgrade"
                        : "Switch to " + plan.name}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      </div>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="h-4 w-4 text-primary" />
            Billing Questions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <p className="font-medium">Can I cancel anytime?</p>
            <p className="mt-0.5 text-muted-foreground">
              Yes — use the Cancel subscription button above. You keep full access until the end of the
              current billing period, then drop to the free tier.
            </p>
          </div>
          <Separator />
          <div>
            <p className="font-medium">Can I get a refund?</p>
            <p className="mt-0.5 text-muted-foreground">
              Yes — contact us within 14 days of any charge (including your first charge after the
              7-day free trial) and we&apos;ll refund it through Paddle. See our{" "}
              <a className="underline underline-offset-2" href="/refund-policy">
                Refund &amp; Cancellation Policy
              </a>
              .
            </p>
          </div>
          <Separator />
          <div>
            <p className="font-medium">What happens when I switch plans?</p>
            <p className="mt-0.5 text-muted-foreground">
              Upgrades apply immediately through Paddle checkout; cancellations take effect at the end of
              the current billing period so you don&apos;t lose time you&apos;ve paid for.
            </p>
          </div>
          <Separator />
          <div>
            <p className="font-medium">How do discount codes work?</p>
            <p className="mt-0.5 text-muted-foreground">
              Enter a code before choosing a plan — it&apos;s applied to your first invoice at
              checkout.
            </p>
          </div>
        </CardContent>
      </Card>

      <EntitlementPicker />
    </div>
  );
}
