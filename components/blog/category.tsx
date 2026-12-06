import { Award, Scale, Globe, Lightbulb, Briefcase, type LucideIcon } from "lucide-react";
import type { BlogCategory } from "@prisma/client";
import { cn } from "@/lib/utils";

/**
 * Category-to-color mapping uses the app's existing --chart-1..5 tokens (already defined per
 * theme in globals.css, already exposed as Tailwind bg-chart and text-chart utilities) rather
 * than any new hardcoded hex — so a given category always renders the same relative color, and
 * that color adapts correctly across all 6 site themes (Light/Dark/Ocean/Forest/Sunset/
 * Midnight) the same way the rest of the app's data-viz colors do. Icons reuse the same
 * vocabulary already used for real certifications elsewhere (Award, Globe, Scale in
 * components/landing/certifications-explorer.tsx).
 */
export const CATEGORY_META: Record<BlogCategory, { label: string; icon: LucideIcon; bg: string; fg: string }> = {
  CPA: { label: "CPA", icon: Award, bg: "bg-chart-1/15", fg: "text-chart-1" },
  CMA: { label: "CMA", icon: Scale, bg: "bg-chart-2/15", fg: "text-chart-2" },
  ACCA: { label: "ACCA", icon: Globe, bg: "bg-chart-3/15", fg: "text-chart-3" },
  STUDY_TIPS: { label: "Study tips", icon: Lightbulb, bg: "bg-chart-4/15", fg: "text-chart-4" },
  CAREER: { label: "Career", icon: Briefcase, bg: "bg-chart-5/15", fg: "text-chart-5" },
};

export const BLOG_CATEGORIES = Object.keys(CATEGORY_META) as BlogCategory[];

export function CategoryThumbnail({
  category,
  className,
  iconClassName = "h-10 w-10",
}: {
  category: BlogCategory;
  className?: string;
  iconClassName?: string;
}) {
  const meta = CATEGORY_META[category];
  return (
    <div className={cn("flex items-center justify-center", meta.bg, className)} aria-hidden="true">
      <meta.icon className={cn(meta.fg, iconClassName)} />
    </div>
  );
}

export function CategoryBadge({ category, className }: { category: BlogCategory; className?: string }) {
  const meta = CATEGORY_META[category];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", meta.bg, meta.fg, className)}>
      <meta.icon className="h-3 w-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
