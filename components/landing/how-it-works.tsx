import { Target, Bot, ClipboardCheck, TrendingUp, type LucideIcon } from "lucide-react";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";

const steps: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: Target, title: "Pick your certification", description: "Choose CPA, CMA, ACCA or another track and get a study plan built around it." },
  { icon: Bot, title: "Study with AI", description: "Work through topics with an AI tutor that explains concepts and answers your questions instantly." },
  { icon: ClipboardCheck, title: "Practice mock exams", description: "Sit realistic timed exams drawn from a real question bank, with full explanations." },
  { icon: TrendingUp, title: "Track your progress", description: "See where you're strong and where to focus next, so your study time actually counts." },
];

export function HowItWorks() {
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            From first topic to exam day, in four steps
          </p>
        </div>

        <ol className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <RevealOnScroll key={step.title} delay={i * 0.08}>
              <li className="relative h-full rounded-3xl border bg-card p-6 shadow-sm backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <div className="inline-flex rounded-lg bg-primary/10 p-3">
                    <step.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                  </div>
                  <span className="text-4xl font-bold text-muted-foreground/20 tabular-nums">
                    {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
              </li>
            </RevealOnScroll>
          ))}
        </ol>
      </div>
    </section>
  );
}
