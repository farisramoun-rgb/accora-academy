import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { getSubscription } from "@/services/payment.service";
import { Pricing } from "@/components/landing/pricing";
import { PricingComparisonTable } from "@/components/landing/pricing-comparison-table";
import { FAQ } from "@/components/landing/faq";
import { FAQ_DEFAULTS } from "@/components/landing/schemas";

const TITLE = "Pricing | Accora Academy";
const DESCRIPTION = "Choose the plan that works for you";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: ["/logo.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/logo.png"] },
};

const BILLING_FAQ_ITEMS = [
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes. Cancel from the billing portal in Settings → Billing and you keep full access until the end of the current billing period — then you drop to the free tier automatically.",
  },
  {
    question: "What happens when I switch plans?",
    answer:
      "Upgrades apply immediately with a prorated charge; downgrades take effect at your next renewal, so you never lose time you've already paid for.",
  },
  {
    question: "Do discount codes work on any plan?",
    answer:
      "Enter a code before choosing a plan (signed in, on the billing page) and it's applied to your first invoice at checkout.",
  },
];

export default async function PricingPage() {
  const session = await auth();
  let authState: { authenticated: boolean; currentPlanKey: string | null } = {
    authenticated: false,
    currentPlanKey: null,
  };
  if (session?.user?.id) {
    authState = { authenticated: true, currentPlanKey: null };
    try {
      const subscription = await getSubscription(session.user.id);
      authState.currentPlanKey = subscription?.plan ?? "STARTER";
    } catch {
      // Signed in but subscription lookup failed — treat as a signed-in user on no plan yet.
    }
  }

  return (
    <>
      <div className="py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight">Pricing</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Simple, transparent pricing for every student
        </p>
      </div>
      <Pricing authState={authState} />
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <PricingComparisonTable />
      </div>
      <FAQ items={[...FAQ_DEFAULTS.items, ...BILLING_FAQ_ITEMS]} />
    </>
  );
}
