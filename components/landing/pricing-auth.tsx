"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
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
 */
export function PricingCardsWithAuth({ plans }: { plans: PlanCardData[] }) {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    currentPlanKey: null,
  });

  useEffect(() => {
    let cancelled = false;
    // Paddle's hosted checkout returns here with ?_ptxn=<transaction id> (the account's
    // default payment link is this page). The plan is provisioned by webhook, a few seconds
    // behind the redirect — point the user at Billing rather than claiming instant success.
    if (new URLSearchParams(window.location.search).get("_ptxn")) {
      toast.success("Thanks! Your new plan activates within a few seconds — check Settings → Billing.");
    }
    fetch("/api/subscription")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plan?: string } | null) => {
        if (cancelled || !data?.plan) return;
        setAuthState({ authenticated: true, currentPlanKey: data.plan });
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
