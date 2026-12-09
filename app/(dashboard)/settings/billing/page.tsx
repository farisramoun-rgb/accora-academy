import { listActivePricingPlans } from "@/services/monetization.service";
import { BillingClient, type BillingPlan } from "./billing-client";

/**
 * Server shell for the billing page. The plan list is read here (and, like /pricing, baked into
 * the prerendered HTML) so the plan cards appear with the page instead of after a client
 * round-trip to /api/plans. Only the per-user subscription is fetched in the browser.
 */
export default async function SettingsBillingPage() {
  const plans = await listActivePricingPlans();

  const initialPlans: BillingPlan[] = plans.map((plan) => ({
    id: plan.id,
    planKey: plan.planKey,
    name: plan.name,
    priceMonthly: plan.priceMonthly,
    priceYearly: plan.priceYearly,
    features: Array.isArray(plan.features) ? (plan.features as string[]) : [],
    isPopular: plan.isPopular,
  }));

  return <BillingClient initialPlans={initialPlans} />;
}
