import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, Bot, ClipboardCheck, Gauge, Check } from "lucide-react";
import { getCapabilitySignals } from "@/services/landing-stats.service";
import { CountUp } from "@/components/landing/count-up";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { HeroNodeGraphic } from "@/components/landing/hero-node-graphic";
import { ProgressRing } from "@/components/study/progress-ring";

const CERTS = ["CPA", "CMA", "ACCA"];

const FEATURES = [
  { icon: Bot, label: "AI tutor that knows your weak areas" },
  { icon: ClipboardCheck, label: "Timed mock exams with full review" },
  { icon: Gauge, label: "Readiness score and weakness heatmap" },
];

/**
 * Landing hero — server component. Left column: value prop copy. Right column: a readiness-
 * card preview of the real Progress feature (same "realistic illustrative numbers, not the
 * account's actual empty-demo state" convention already used by the showcase panels further
 * down the page — not a claim about any specific or aggregate real user). The stat band below
 * stays honest capability signals (certifications / topics / practice questions counted from
 * real content), never fabricated popularity or pass-rate claims (ADR 0001).
 */
export async function HeroSection() {
  const { certifications, topics, questions } = await getCapabilitySignals();

  const signals = [
    { value: certifications, label: certifications === 1 ? "Certification" : "Certifications" },
    { value: topics, label: "Study topics" },
    { value: questions, label: "Practice questions" },
  ].filter((s) => s.value > 0);

  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-6 py-16 sm:py-20 lg:px-12 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <RevealOnScroll>
            <div className="inline-flex items-center rounded-full border bg-card/60 px-4 py-1.5 text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-8">
              AI-Powered Accounting Education
            </div>

            <h1 className="font-display text-4xl tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Pass your certification, <span className="text-primary">faster</span>.
            </h1>

            <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
              AI-powered prep with real mock exams and progress analytics that show exactly
              what to study next.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {CERTS.map((c) => (
                <span key={c} className="rounded-full border bg-card px-3 py-1 text-sm font-medium">
                  {c}
                </span>
              ))}
            </div>

            <ul className="mt-6 space-y-2.5">
              {FEATURES.map((f) => (
                <li key={f.label} className="flex items-center gap-2.5 text-sm sm:text-base">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Check className="h-3 w-3 text-primary" aria-hidden="true" />
                  </span>
                  {f.label}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex items-center gap-4">
              <Button size="lg" className="rounded-full px-7 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30" asChild>
                <Link href="/register">
                  Start for free
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="rounded-full px-7" asChild>
                <Link href="/features">Watch demo</Link>
              </Button>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delay={0.1}>
            <div className="mx-auto w-full max-w-sm rounded-3xl border bg-card p-6 shadow-xl sm:p-8">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">Your exam readiness</p>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                  On track
                </span>
              </div>

              <div className="mt-6 flex justify-center">
                <ProgressRing percent={78} size={140} strokeWidth={10} ringColorClassName="stroke-primary">
                  <span className="text-4xl font-bold tabular-nums">78%</span>
                </ProgressRing>
              </div>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                FAR section &middot; 24 days to target date
              </p>
            </div>
          </RevealOnScroll>
        </div>

        {signals.length > 0 && (
          <RevealOnScroll delay={0.15}>
            <dl className="mt-16 grid grid-cols-3 gap-8 mx-auto max-w-lg">
              {signals.map((s) => (
                <div key={s.label} className="text-center">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">
                    <CountUp value={s.value} />
                  </dd>
                  <div className="text-sm text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </dl>
          </RevealOnScroll>
        )}

        <HeroNodeGraphic />
      </div>
    </section>
  );
}
