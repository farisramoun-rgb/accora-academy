import { Bot, BookOpen, BarChart3, FileText, Lightbulb, Shield, type LucideIcon } from "lucide-react";
import { FEATURES_DEFAULTS, type FeaturesContent } from "@/components/landing/schemas";

const ICON_MAP: Record<string, LucideIcon> = {
  Bot,
  BookOpen,
  FileText,
  BarChart3,
  Lightbulb,
  Shield,
};

export function Features(props: Partial<FeaturesContent> = {}) {
  const { heading, subtitle, items } = { ...FEATURES_DEFAULTS, ...props };
  return (
    <section className="py-24 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{subtitle}</p>
        </div>

        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((feature) => {
            const Icon = ICON_MAP[feature.icon] ?? Bot;
            return (
              <div
                key={feature.title}
                className="group rounded-xl border bg-card p-6 shadow-sm transition-all hover:shadow-md"
              >
                <div className="inline-flex rounded-lg bg-primary/10 p-3">
                  <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
