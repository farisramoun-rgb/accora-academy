import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, Play } from "lucide-react";
import { HERO_DEFAULTS, type HeroContent } from "@/components/landing/schemas";

export function Hero(props: Partial<HeroContent> = {}) {
  const {
    badge,
    headlineTop,
    headlineHighlight,
    subtitle,
    primaryCta,
    secondaryCta,
    stats,
  } = { ...HERO_DEFAULTS, ...props };
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-background via-background to-muted/30">
      <div aria-hidden="true" className="absolute inset-0 bg-[url('/images/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24 sm:py-32 lg:py-40">
        <div className="relative text-center">
          {badge && (
            <div className="inline-flex items-center rounded-full border bg-muted/50 px-4 py-1.5 text-sm font-medium mb-8">
              {badge}
            </div>
          )}

          <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            {headlineTop}
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
              {headlineHighlight}
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            {subtitle}
          </p>

          <div className="mt-10 flex items-center justify-center gap-4">
            <Button size="lg" asChild>
              <Link href={primaryCta.href}>
                {primaryCta.label}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href={secondaryCta.href}>
                <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                {secondaryCta.label}
              </Link>
            </Button>
          </div>

          {stats.length > 0 && (
            <div className="mt-16 grid grid-cols-3 gap-8 mx-auto max-w-lg">
              {stats.map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
