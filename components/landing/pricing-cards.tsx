"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { planHighlights } from "@/lib/plan-labels";
import type { PlanType } from "@/lib/plan-config";

export interface PlanCardData {
  id: string;
  planKey: PlanType;
  name: string;
  description: string | null;
  /** cents */
  priceMonthly: number;
  /** cents; null when the admin hasn't set a yearly price */
  priceYearly: number | null;
  features: string[];
  isPopular: boolean;
  /** true when the DB has a yearly price for this plan (kept equal to the Paddle yearly charge) */
  yearlySupported: boolean;
}

export interface AuthState {
  authenticated: boolean;
  /** the visitor's current plan key when signed in, null for anonymous */
  currentPlanKey: string | null;
}

type Interval = "monthly" | "yearly";

const priceFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function yearlyDiscountPercent(plan: PlanCardData): number | null {
  if (!plan.priceYearly || plan.priceYearly === 0 || plan.priceMonthly === 0) return null;
  const discount = Math.round((1 - plan.priceYearly / (plan.priceMonthly * 12)) * 100);
  return discount > 0 ? discount : null;
}

/** Admin-editable feature text that merely restates a config-derived highlight is skipped, so
 *  the card shows real extras rather than the same claim twice in two font sizes. */
function dedupeFeatures(features: string[], highlights: string[]): string[] {
  const lower = highlights.map((h) => h.toLowerCase());
  return features.filter((feature) => {
    const f = feature.toLowerCase();
    return !lower.some((h) => h.includes(f) || f.includes(h));
  });
}

/**
 * Landing pricing cards with an honest monthly/yearly toggle: the toggle only renders when at
 * least one plan has a yearly price in the DB (kept equal to the Paddle yearly charge), so
 * the page can never advertise a billing interval the checkout can't actually charge.
 * CTAs adapt to session state: anonymous → /register; signed-in → /settings/billing checkout;
 * the visitor's current plan is marked and disabled.
 */
export function PricingCards({
  plans,
  authState = { authenticated: false, currentPlanKey: null },
}: {
  plans: PlanCardData[];
  authState?: AuthState;
}) {
  const [interval, setInterval] = useState<Interval>("monthly");

  const yearlySupported = (plan: PlanCardData) => plan.priceYearly !== null && plan.yearlySupported;
  const anyYearly = plans.some(yearlySupported);
  const maxDiscount = Math.max(
    0,
    ...plans.map((p) => (anyYearly && yearlySupported(p) ? yearlyDiscountPercent(p) ?? 0 : 0)),
  );

  return (
    <>
      {anyYearly && (
        <div className="mt-8 flex justify-center">
          <div className="inline-flex rounded-full border bg-card p-1 shadow-sm" role="group" aria-label="Billing interval">
            <IntervalButton active={interval === "monthly"} onClick={() => setInterval("monthly")}>
              Monthly
            </IntervalButton>
            <IntervalButton active={interval === "yearly"} onClick={() => setInterval("yearly")}>
              Yearly
              {maxDiscount > 0 && (
                <span className="ml-1.5 rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  Save {maxDiscount}%
                </span>
              )}
            </IntervalButton>
          </div>
        </div>
      )}

      <div
        className={cn(
          "mt-16 grid gap-8 sm:grid-cols-2",
          plans.length >= 5 ? "lg:grid-cols-5" : plans.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
        )}
      >
        {plans.map((plan) => {
          const highlights = planHighlights(plan.planKey);
          const extras = dedupeFeatures(plan.features ?? [], highlights);
          const isCurrent = authState.authenticated && authState.currentPlanKey === plan.planKey;
          const isFree = plan.priceMonthly === 0;
          const showYearly = interval === "yearly" && yearlySupported(plan);
          const discount = yearlyDiscountPercent(plan);

          let priceDisplay: string;
          let priceSuffix: string;
          let priceSub: string | null = null;
          if (isFree) {
            priceDisplay = priceFormatter.format(0);
            priceSuffix = "";
            priceSub = "forever";
          } else if (showYearly && plan.priceYearly) {
            priceDisplay = priceFormatter.format(plan.priceYearly / 100);
            priceSuffix = "/year";
            priceSub = `${priceFormatter.format(plan.priceYearly / 1200)}/month equivalent${discount ? ` · save ${discount}%` : ""}`;
          } else {
            priceDisplay = priceFormatter.format(plan.priceMonthly / 100);
            priceSuffix = "/month";
            priceSub = interval === "yearly" && !yearlySupported(plan) ? "billed monthly" : null;
          }

          // CTA per session state: current plan is disabled; anonymous goes to /register;
          // signed-in users go straight to their billing/checkout page.
          const href = authState.authenticated ? "/settings/billing" : "/register";
          const ctaLabel = isCurrent
            ? "Current Plan"
            : isFree
            ? authState.authenticated
              ? "Downgrade to Free"
              : "Get Started"
            : authState.authenticated
            ? authState.currentPlanKey === "STARTER" || authState.currentPlanKey === "FREE"
              ? `Upgrade to ${plan.name}`
              : `Switch to ${plan.name}`
            : `Start with ${plan.name}`;

          return (
            // Badge lives in this wrapper, not inside <Card>, because Card has overflow-hidden
            // (for its own rounded corners) which would clip a badge positioned to hang above it.
            <div key={plan.id} className="relative">
              {plan.isPopular && !isCurrent && (
                <div className="absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-md">
                    Most Popular
                  </span>
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-md">
                    Your Plan
                  </span>
                </div>
              )}
              <Card
                className={cn(
                  "relative flex h-full flex-col transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl",
                  isCurrent
                    ? "border-2 border-primary shadow-xl shadow-primary/20"
                    : plan.isPopular
                    ? "bg-primary/[0.03] ring-2 ring-primary shadow-xl shadow-primary/20 lg:scale-[1.03]"
                    : "hover:ring-primary/30",
                )}
              >
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  {plan.description && <CardDescription>{plan.description}</CardDescription>}
                  <div className="mt-4">
                    <span className="text-4xl font-bold tabular-nums">{priceDisplay}</span>
                    <span className="text-muted-foreground">{priceSuffix}</span>
                    {priceSub && <p className="mt-1 text-xs text-muted-foreground">{priceSub}</p>}
                    {!isFree && (
                      <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        7-day free trial
                      </p>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
                  <ul className="space-y-2.5">
                    {highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span className="text-sm font-medium">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                  {extras.length > 0 && (
                    <>
                      <div className="border-t pt-3" />
                      <ul className="space-y-2">
                        {extras.map((extra) => (
                          <li key={extra} className="flex items-start gap-2">
                            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="text-sm text-muted-foreground">{extra}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </CardContent>
                <CardFooter>
                  {isCurrent ? (
                    <Button className="w-full" variant="outline" disabled>
                      Current Plan
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      variant={plan.isPopular ? "default" : isFree ? "outline" : "secondary"}
                      asChild
                    >
                      <Link href={href}>{ctaLabel}</Link>
                    </Button>
                  )}
                </CardFooter>
              </Card>
            </div>
          );
        })}
      </div>
    </>
  );
}

function IntervalButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
        active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
