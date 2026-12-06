import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, Check } from "lucide-react";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";

// Verifiably true facts about the signup/checkout flow (app/api/checkout/route.ts never touches
// Stripe for the STARTER plan), not marketing fluff — kept honest per ADR 0001.
const TRUST_POINTS = [
  "No credit card required to start",
  "Cancel or change plans anytime",
  "Real question bank, real explanations",
];

export function FinalCta() {
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-600 px-6 py-16 text-center sm:px-16">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
              Ready to start preparing?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-white/80">
              Create a free account and study your first topic with the AI tutor today.
            </p>

            <div className="mt-8 flex items-center justify-center gap-4">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/register">
                  Start for free
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link href="/pricing">View pricing</Link>
              </Button>
            </div>

            <ul className="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {TRUST_POINTS.map((point) => (
                <li key={point} className="flex items-center gap-1.5 text-sm text-white/80">
                  <Check className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
