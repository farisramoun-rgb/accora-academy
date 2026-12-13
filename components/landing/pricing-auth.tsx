"use client";

import { useEffect, useState } from "react";
import { PricingCards, type PlanCardData, type AuthState } from "@/components/landing/pricing-cards";

/**
 * Client wrapper around the (presentational) pricing cards. The plan data itself is fetched
 * by the server component `Pricing` and passed in as props — importing that async server
 * component into a client component (the previous shape) dragged Prisma into the browser
 * bundle and crashed hydration on /pricing.
 *
 * Session state is fetched here from /api/subscription instead of during SSR so pages that
 * include the pricing section stay statically rendered; Cloudflare serves the prerendered
 * HTML straight from the assets binding.
 *
 * Checkout is Polar's hosted page: signed-in CTAs lead to /settings/billing, which creates
 * the Polar checkout server-side and redirects the student to pay. The subscription state
 * shown here comes from the webhook-provisioned row, so it is correct on the next load.
 */
export function PricingCardsWithAuth({ plans }: { plans: PlanCardData[] }) {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    currentPlanKey: null,
  });

  useEffect(() => {
    let cancelled = false;

    fetch("/api/subscription")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plan?: string } | null) => {
        if (cancelled) return;
        if (data?.plan) {
          setAuthState({ authenticated: true, currentPlanKey: data.plan });
        }
      })
      .catch(() => {
        // Signed out (401) or offline — the default signed-out state is correct.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <PricingCards plans={plans} authState={authState} />;
}
