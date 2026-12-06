import Link from "next/link";
import { listActivePricingPlans } from "@/services/monetization.service";
import { getCapabilitySignals } from "@/services/landing-stats.service";
import { PRICING_DEFAULTS, type PricingContent } from "@/components/landing/schemas";
import { PLANS } from "@/lib/plan-config";
import { PricingCards, type PlanCardData, type AuthState } from "@/components/landing/pricing-cards";

/**
 * Landing pricing — server component reading the same live, admin-editable `PricingPlan`
 * rows (`listActivePricingPlans`) that power the real in-app upgrade flow at
 * /settings/billing, so the public price never drifts from what a subscriber is actually
 * charged or what /admin/monetization currently advertises.
 *
 * Session state is passed in as props (rather than read here) so pages that include this
 * section — the homepage — can stay statically rendered; only /pricing renders it signed-in.
 * A plan participates in the yearly toggle only when the DB has a yearly price AND a Stripe
 * yearly price ID is configured for it.
 */
export async function Pricing(
  props: Partial<PricingContent> & { authState?: AuthState } = {},
) {
  const { heading, subtitle, authState } = { ...PRICING_DEFAULTS, ...props };
  const [plans, signals] = await Promise.all([listActivePricingPlans(), getCapabilitySignals()]);

  const cardPlans: PlanCardData[] = plans.map((plan) => ({
    id: plan.id,
    planKey: plan.planKey as PlanCardData["planKey"],
    name: plan.name,
    description: plan.description,
    priceMonthly: plan.priceMonthly,
    priceYearly: plan.priceYearly,
    features: Array.isArray(plan.features) ? (plan.features as string[]) : [],
    isPopular: plan.isPopular,
    stripeYearly:
      plan.planKey !== "FREE" && !!PLANS[plan.planKey as keyof typeof PLANS]?.stripeYearlyPriceId,
  }));

  const statLabels: { value: number; label: string }[] = [
    { value: signals.certifications, label: signals.certifications === 1 ? "Certification" : "Certifications" },
    { value: signals.topics, label: "Study topics" },
    { value: signals.questions, label: "Practice questions" },
  ].filter((s) => s.value > 0);

  return (
    <section className="py-24 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{subtitle}</p>
          {statLabels.length > 0 && (
            <p className="mt-6 text-sm text-muted-foreground">
              {statLabels.map((stat, i) => (
                <span key={stat.label}>
                  {i > 0 && " · "}
                  <span className="font-semibold text-foreground">{stat.value}</span> {stat.label}
                </span>
              ))}
              {" — "}all included in the plans below.
            </p>
          )}
        </div>

        <PricingCards plans={cardPlans} authState={authState} />

        <p className="mt-10 text-center text-sm text-muted-foreground">
          Prices in USD · Taxes calculated at checkout &middot; No credit card required for the Free
          plan &middot; Cancel or change plans anytime
        </p>
        <p className="mt-3 text-center">
          <Link
            href="/pricing#compare"
            className="text-sm font-medium text-primary hover:underline"
          >
            Compare all features ↓
          </Link>
        </p>
      </div>
    </section>
  );
}
