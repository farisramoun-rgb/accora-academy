import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  Languages,
  BookOpen,
  FlaskConical,
  ClipboardCheck,
  BarChart3,
  Layers,
  GraduationCap,
  ArrowRight,
  Scale,
  CircleDollarSign,
  MessageCircleQuestion,
  type LucideIcon,
} from "lucide-react";
import { getCapabilitySignals } from "@/services/landing-stats.service";
import { CountUp } from "@/components/landing/count-up";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { HowItWorks } from "@/components/landing/how-it-works";
import { FinalCta } from "@/components/landing/final-cta";

export const metadata: Metadata = {
  title: "About | Accora Academy",
  description: "AI-powered, exam-focused prep for CPA and CMA. Learn about Accora Academy's mission to help accounting students pass their certification exams.",
  openGraph: {
    title: "About | Accora Academy",
    description: "AI-powered, exam-focused prep for CPA and CMA. Learn about Accora Academy's mission to help accounting students pass their certification exams.",
    type: "website",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "About | Accora Academy",
    description: "AI-powered, exam-focused prep for CPA and CMA. Learn about Accora Academy's mission to help accounting students pass their certification exams.",
    images: ["/logo.png"],
  },
};

const DIFFERENTIATORS: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Bot,
    title: "A real AI tutor",
    description:
      "Not a chatbot bolted onto a video library. Ask a question about any topic and get an answer grounded in that topic's actual curriculum — and when a question falls outside it, the tutor searches the live web to fill the gap instead of guessing.",
  },
  {
    icon: FlaskConical,
    title: "Interactive concept simulators",
    description:
      "Many topics include a built-in simulator that walks you through a worked scenario — formulas, journal entries, decision trade-offs — instead of leaving you to reverse-engineer a static example.",
  },
  {
    icon: Languages,
    title: "English + Arabic",
    description:
      "Elite and Unlimited plans include full study content in both English and Arabic, not just an interface translation.",
  },
  {
    icon: BookOpen,
    title: "Structured, exam-focused lessons",
    description:
      "Every topic is broken into a clear objective, focused content, and a quick check — not a 45-minute video you hope sticks.",
  },
];

const WHATS_INSIDE: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: GraduationCap,
    title: "Full certification curricula",
    description:
      "Published books → chapters → topics per certification, so you always study within a defined syllabus rather than an unstructured pile of content.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Per-certification tutor agents",
    description:
      "The AI tutor runs a dedicated agent per certification, grounded in that exam's curriculum — CPA questions get CPA framing, CMA questions get CMA framing.",
  },
  {
    icon: ClipboardCheck,
    title: "Timed mock exams",
    description:
      "Realistic exams drawn from the question bank, with MCQs and task-based simulations, full answer explanations, and retakes depending on your plan.",
  },
  {
    icon: Layers,
    title: "Practice & flashcards",
    description:
      "Section-level practice questions and spaced flashcards generated from the topics you're studying.",
  },
  {
    icon: BarChart3,
    title: "Progress analytics",
    description:
      "Topic-level breakdowns, adaptive difficulty, and pass-probability tracking show where you actually stand — available as your plan allows.",
  },
  {
    icon: Scale,
    title: "Built-in integrity",
    description:
      "Content and stats shown anywhere on the site come from the live database, not marketing numbers — if a figure appears, it's a count we can point to.",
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
  {
    icon: MessageCircleQuestion,
    href: "/contact",
    title: "Ask us anything",
    description: "Questions about a certification, billing, or something technical — get in touch.",
  },
];

/**
 * Real, honest About page — no fabricated founder story, team bios, credentials, location, or
 * user-count stats (none of that exists to draw from). The stat band reuses the same
 * getCapabilitySignals() service as the homepage hero: real counts from the database, never
 * popularity claims. Differentiators and the platform inventory are limited to features that
 * actually exist in the product; plan-gated features are labelled as such.
 */
export default async function AboutPage() {
  const { certifications, topics, questions } = await getCapabilitySignals();

  const signals = [
    { value: certifications, label: certifications === 1 ? "Certification" : "Certifications" },
    { value: topics, label: "Study topics" },
    { value: questions, label: "Practice questions" },
  ].filter((s) => s.value > 0);

  return (
    <>
      <div className="mx-auto max-w-4xl px-4 py-24 sm:px-6 lg:px-8">
        <RevealOnScroll className="text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">About Accora Academy</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Accounting certification exams have real, well-documented failure rates — and rarely
            because candidates aren&apos;t capable. Most prep tools are still built around hours
            of video, with no clear signal on what to study next or why an answer was wrong. We
            built Accora Academy to pair a real AI tutor with a structured, exam-focused
            curriculum and honest progress tracking, so you always know where you actually stand.
          </p>
        </RevealOnScroll>

        {signals.length > 0 && (
          <RevealOnScroll delay={0.1}>
            <dl className="mx-auto mt-16 grid max-w-lg grid-cols-3 gap-8">
              {signals.map((s) => (
                <div key={s.label} className="text-center">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-3xl font-bold tabular-nums">
                    <CountUp value={s.value} />
                  </dd>
                  <div className="mt-1 text-sm text-muted-foreground">{s.label}</div>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              And growing — new topics, questions, and simulators are added continuously as the
              curriculum expands.
            </p>
          </RevealOnScroll>
        )}
      </div>

      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">What makes us different</h2>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {DIFFERENTIATORS.map((d, i) => (
              <RevealOnScroll key={d.title} delay={i * 0.08}>
                <div className="h-full rounded-3xl border bg-card p-6 shadow-sm">
                  <div className="inline-flex rounded-lg bg-primary/10 p-3">
                    <d.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{d.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{d.description}</p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">What&apos;s inside the platform</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Everything listed here exists in the product today
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHATS_INSIDE.map((f, i) => (
              <RevealOnScroll key={f.title} delay={i * 0.06}>
                <div className="flex h-full flex-col rounded-2xl border bg-card p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex rounded-lg bg-primary/10 p-2.5">
                      <f.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                    </div>
                    <h3 className="font-semibold">{f.title}</h3>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{f.description}</p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      <HowItWorks />

      <section className="py-16">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <RevealOnScroll>
            <blockquote className="border-l-4 border-primary pl-6 text-left sm:pl-8">
              <p className="text-2xl font-semibold tracking-tight sm:text-3xl text-balance">
                &ldquo;To empower aspiring accounting professionals with AI-powered tools and a
                comprehensive curriculum that makes certification preparation efficient,
                effective, and honest about where you actually stand.&rdquo;
              </p>
              <p className="mt-4 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Our mission
              </p>
            </blockquote>
          </RevealOnScroll>
        </div>
      </section>

      <section className="pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-3">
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
