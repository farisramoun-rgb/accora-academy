import Stripe from "stripe";
import { PLANS, type PlanType } from "@/lib/plan-config";

// Placeholder fallback keeps module import safe during prerender/CI builds without
// STRIPE_SECRET_KEY; real API calls use the env key at runtime.
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "sk_test_missing_at_build_only", {
  apiVersion: "2026-06-24.dahlia",
  typescript: true,
});

// The plan config lives in lib/plan-config.ts (client-safe: no SDK import at module scope;
// instantiating Stripe in a module that client components import crashes the browser bundle).
// Re-exported here so every server consumer can keep importing from "@/lib/stripe".
export { PLANS };
export type { PlanType };

