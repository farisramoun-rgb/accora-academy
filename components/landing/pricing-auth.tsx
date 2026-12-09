"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PricingCards, type PlanCardData, type AuthState } from "@/components/landing/pricing-cards";
import { ensurePaddle } from "@/lib/paddle-checkout";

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
 * This page is also Paddle's default payment link, so a checkout link lands here as
 * `?_ptxn=<transaction id>`. Initializing Paddle.js is all that's needed: it detects the
 * parameter and opens the checkout overlay for that transaction automatically.
 */
export function PricingCardsWithAuth({ plans }: { plans: PlanCardData[] }) {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    currentPlanKey: null,
  });

  useEffect(() => {
    let cancelled = false;
    const hasHostedTransaction = new URLSearchParams(window.location.search).get("_ptxn");

    const initHostedCheckout = (paddleCustomerId?: string) => {
      void ensurePaddle(paddleCustomerId).then((readiness) => {
        if (cancelled) return;
        if (readiness === "no-token") {
          toast.error("Checkout isn't configured yet. Please contact support.");
        } else if (readiness === "failed") {
          toast.error("Could not load the secure checkout. Please refresh and try again.");
        }
        // "ready": Paddle.js opens the checkout for the _ptxn transaction by itself.
      });
    };

    fetch("/api/subscription")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plan?: string; paddleCustomerId?: string | null } | null) => {
        if (cancelled) return;
        if (data?.plan) {
          setAuthState({ authenticated: true, currentPlanKey: data.plan });
        }
        // Initialize AFTER the subscription fetch so a signed-in customer's Paddle customer
        // ID can be passed as pwCustomer (Retain) on this first Initialize.
        if (hasHostedTransaction) initHostedCheckout(data?.paddleCustomerId ?? undefined);
      })
      .catch(() => {
        // Signed out (401) or offline — the default signed-out state is correct, but a hosted
        // checkout transaction still needs Paddle.js initialized to open.
        if (!cancelled && hasHostedTransaction) initHostedCheckout();
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <PricingCards plans={plans} authState={authState} />;
}
