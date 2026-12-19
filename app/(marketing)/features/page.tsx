import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  FlaskConical,
  ClipboardCheck,
  Layers,
  BarChart3,
  Languages,
  ShieldCheck,
  ArrowRight,
  GraduationCap,
  CircleDollarSign,
  Check,
  type LucideIcon,
} from "lucide-react";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { FinalCta } from "@/components/landing/final-cta";

const TITLE = "Features | Accora Academy";
const DESCRIPTION =
  "A curriculum-grounded AI tutor, interactive concept simulators, timed mock exams, and honest progress tracking for CPA and CMA.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: ["/logo.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/logo.png"] },
};

/** Flagship features get deep-dive rows; the rest a compact grid. Every claim here maps to
 *  something shipped in the product, and plan-gated features say so. */
const DEEP_DIVES: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  href: string;
  hrefLabel: string;
}[] = [
  {
    icon: Bot,
    eyebrow: "AI tutor",
    title: "Answers grounded in the actual curriculum",
    description:
      "Every certification gets its own tutor agent, grounded in that exam's published content — so a CPA question gets answered with CPA framing, not generic internet accounting.",
    bullets: [
      "Explanations tied to the topic you're studying",
      "Live web search when a question falls outside the curriculum — it looks it up instead of guessing",
      "Practice problems, summaries, and flashcards generated on demand",
    ],
    href: "/certifications",
    hrefLabel: "See the curricula it's grounded in",
  },
  {
    icon: FlaskConical,
    eyebrow: "Concept simulators",
    title: "Work through scenarios, not just readings",
    description:
      "Many topics include a built-in simulator that walks you step by step through a worked scenario — formulas in action, journal entries, decision trade-offs — instead of leaving you to reverse-engineer a static example.",
    bullets: [
      "Interactive walkthroughs tied to specific topics",
      "Formula-driven and scenario-driven modes",
      "Rolling out topic by topic as the curriculum expands",
    ],
    href: "/certifications",
    hrefLabel: "Browse topics with simulators",
  },
  {
    icon: ClipboardCheck,
    eyebrow: "Mock exams",
    title: "Exam day, rehearsed",
    description:
      "Sit realistic timed exams drawn from the real question bank — multiple-choice questions and task-based simulations — with a full explanation for every answer, right or wrong.",
    bullets: [
      "Timed, exam-like conditions",
      "Task-based simulations alongside MCQs",
      "Answer explanations with distractor rationale",
      "Retakes and exam-library access depend on your plan",
    ],
    href: "/pricing",
    hrefLabel: "See what each plan includes",
  },
];

const GRID_FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Layers,
    title: "Practice & flashcards",
    description:
      "Section-level practice questions drawn from the real bank, plus flashcards generated from the topics you're studying.",
  },
  {
    icon: BarChart3,
    title: "Progress analytics",
    description:
      "Topic-level breakdowns, adaptive difficulty, and pass-probability tracking — available as your plan allows.",
  },
  {
    icon: Languages,
    title: "English + Arabic",
    description:
      "Elite and Unlimited plans include full study content in both languages, not just an interface translation.",
  },
  {
    icon: ShieldCheck,
    title: "Reviewed before publishing",
    description:
      "Nothing goes live automatically — every topic and question passes through review before it's published to students.",
  },
];

const EXPLORE_LINKS: { icon: LucideIcon; href: string; title: string; description: string }[] = [
  {
    icon: GraduationCap,
    href: "/certifications",
    title: "Browse certifications",
    description: "See the curricula, topic counts, and question banks for each exam path.",
  },
  {
    icon: CircleDollarSign,
    href: "/pricing",
    title: "Compare plans",
    description: "Full feature-by-feature comparison of Free, Starter, Pro, Elite, and Unlimited.",
  },
];

export default function FeaturesPage() {
  return (
    <>
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <RevealOnScroll className="text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Features</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Everything you need to prepare for your accounting certification — a real AI tutor,
            structured content, and honest progress tracking. Everything below is in the product
            today.
          </p>
        </RevealOnScroll>
      </div>

      {/* Prominent demo video — right after the hero so it can't be missed */}
      <section className="py-20 bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Watch the product demo</h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              See Accora Academy in action — AI tutor, concept simulators, timed mock exams,
              and progress tracking for CPA and CMA exam prep.
            </p>
          </div>
          <div className="mt-12 rounded-3xl border bg-card p-4 shadow-sm">
            <video
              controls
              preload="auto"
              src="/demo/product-tour.mp4"
              className="w-full rounded-2xl block"
              poster="/logo.png"
            >
              Your browser doesn&apos;t support embedded video.{" "}
              <a href="/demo/product-tour.mp4" className="text-primary underline underline-offset-4">
                Download the demo video
              </a>
              instead.
            </video>
          </div>
          {/* VideoObject JSON-LD schema for video rich results (ACTIVE schema type per Claude SEO) */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "VideoObject",
                name: "Accora Academy Product Demo",
                description:
                  "A walkthrough of Accora Academy — the AI tutor, interactive concept simulators, timed mock exams (MOKA), and progress tracking for CPA and CMA exam preparation.",
                thumbnailUrl: "https://accoraacademy.com/logo.png",
                uploadDate: new Date().toISOString().split("T")[0],
                duration: "PT3M",
                contentUrl: "https://accoraacademy.com/demo/product-tour.mp4",
                embedUrl: "https://accoraacademy.com/demo",
                publisher: {
                  "@type": "Organization",
                  name: "Accora Academy",
                  logo: {
                    "@type": "ImageObject",
                    url: "https://accoraacademy.com/logo.png",
                  },
                },
              }),
            }}
          />
        </div>
      </section>

      {/* Flagship deep dives */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
          {DEEP_DIVES.map((f, i) => (
            <RevealOnScroll key={f.eyebrow}>
              <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={i % 2 === 1 ? "lg:order-2" : undefined}>
                  <div className="inline-flex rounded-lg bg-primary/10 p-3">
                    <f.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-sm font-medium uppercase tracking-wide text-primary">
                    {f.eyebrow}
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{f.title}</h2>
                  <p className="mt-4 text-muted-foreground">{f.description}</p>
                  <ul className="mt-6 space-y-2.5">
                    {f.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span className="text-sm">{b}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={f.href}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    {f.hrefLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
                {/* Feature panel: a themed panel echoing the product's accent styling, since no
                    fabricated UI screenshot exists to show here — the demo video covers that. */}
                <div className={i % 2 === 1 ? "lg:order-1" : undefined}>
                  <div className="rounded-3xl border bg-gradient-to-br from-primary/[0.08] to-accent/[0.08] p-8 shadow-sm">
                    <div className="rounded-2xl border bg-card p-6 shadow-sm">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <f.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                        {f.eyebrow}
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {f.bullets.map((b) => (
                          <div key={b} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
                            {b}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* Supporting features */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {GRID_FEATURES.map((f, i) => (
              <RevealOnScroll key={f.title} delay={i * 0.06}>
                <div className="h-full rounded-2xl border bg-card p-5 shadow-sm">
                  <div className="inline-flex rounded-lg bg-primary/10 p-2.5">
                    <f.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{f.description}</p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* Where to go next */}
      <section className="pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2">
            {EXPLORE_LINKS.map((link) => (
              <RevealOnScroll key={link.href}>
                <Link
                  href={link.href}
                  className="group flex h-full flex-col rounded-2xl border bg-card p-5 shadow-sm transition-colors hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded-lg bg-primary/10 p-2.5">
                      <link.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 font-semibold group-hover:text-primary">{link.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{link.description}</p>
                </Link>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      <FinalCta />
    </>
  );
}
