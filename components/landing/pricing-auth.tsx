"use client";

import { useEffect, useState } from "react";
import { Pricing } from "@/components/landing/pricing";
import type { AuthState } from "@/components/landing/pricing-cards";

/**
 * Pricing used to be a server component that called `auth()` + a subscription query on every
 * request. That forced the whole page to render dynamically (SSR) on each visit — expensive on
 * the Workers free tier, where a page render must fit in 10 ms of CPU. Fetching the same tiny
 * payload from the client instead keeps /pricing fully static: Cloudflare serves the prerendered
 * HTML straight from the assets binding, and only this one small API call runs in the Worker.
 */
export function PricingWithAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    currentPlanKey: null,
  });

  useEffect(() => {
    let cancelled = false;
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

  return <Pricing authState={authState} />;
}
