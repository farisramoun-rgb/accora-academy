import Link from "next/link";
import { Star, Bot, BookOpen, FileText, BarChart3 } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { ReadinessPreview } from "@/components/auth/readiness-preview";
import { listApprovedTestimonials } from "@/services/testimonial.service";

// A light tint of the active theme's own primary color — used for the few accent elements
// below (headline highlight, star rating, testimonial byline) so they shift hue along with
// the gradient instead of staying hardcoded violet regardless of theme.
const ACCENT_TINT = "color-mix(in oklch, var(--primary) 35%, white)";

// Same icon set already used for these concepts on the marketing hero's orbit graphic
// (components/landing/hero-node-graphic.tsx) — kept consistent rather than emoji.
const PILLS = [
  { icon: Bot, label: "AI Tutor" },
  { icon: BookOpen, label: "Smart Practice" },
  { icon: FileText, label: "Mock Exams" },
  { icon: BarChart3, label: "Analytics" },
];

/**
 * Real content only: the readiness preview is an illustrative widget purpose-built for this
 * dark glass hero (see ReadinessPreview — same "realistic numbers, not the account's actual
 * empty-demo state" convention already used elsewhere, never fabricated). The testimonial slot
 * reads the same admin-approved Testimonial table the homepage uses and simply doesn't render
 * if none are approved yet — no invented name/quote (ADR 0001).
 *
 * The background gradient and accent text are driven by the site's real --primary token
 * (via color-mix), not hardcoded violet/indigo Tailwind classes — so this panel actually
 * changes color across all 6 themes (violet on Light/Dark/Midnight, blue on Ocean, green on
 * Forest, orange on Sunset) instead of always rendering the same fixed gradient regardless of
 * the theme selected elsewhere in the app.
 */
export default async function AuthHero() {
  const testimonials = await listApprovedTestimonials();
  const testimonial = testimonials[0] ?? null;

  return (
    <div
      className="flex h-full items-center overflow-y-auto p-12 text-white"
      style={{
        background:
          "linear-gradient(135deg, color-mix(in oklch, var(--primary) 55%, black) 0%, var(--primary) 55%, color-mix(in oklch, var(--primary) 82%, white) 100%)",
      }}
    >
      <div className="mx-auto w-full max-w-xl space-y-8">
        <Link href="/" aria-label="Accora Academy home" className="flex justify-center">
          <Logo size="md" className="bg-white" />
        </Link>

        <div>
          <h1 className="text-6xl font-bold leading-tight text-balance">
            Master Accounting.
            <br />
            <span style={{ color: ACCENT_TINT }}>Pass Your Exam.</span>
          </h1>

          <p className="mt-6 text-lg text-white/85">
            Your AI-powered partner for CPA, CMA, and ACCA.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {PILLS.map((p) => (
            <div
              key={p.label}
              className="flex items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm"
            >
              <p.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {p.label}
            </div>
          ))}
        </div>

        <ReadinessPreview />

        {testimonial && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            {testimonial.rating != null && (
              <div className="flex gap-0.5" role="img" aria-label={`Rated ${testimonial.rating} out of 5`}>
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" style={{ color: ACCENT_TINT }} aria-hidden="true" />
                ))}
              </div>
            )}
            <p className="mt-2 text-sm text-white/85">&ldquo;{testimonial.quote}&rdquo;</p>
            <p className="mt-2 text-xs font-medium" style={{ color: ACCENT_TINT }}>
              {testimonial.name} &middot; {testimonial.role}
            </p>
          </div>
        )}

        <p className="text-xs text-white/70">
          No credit card required for the Free plan &middot; Cancel or change plans anytime
        </p>
      </div>
    </div>
  );
}
