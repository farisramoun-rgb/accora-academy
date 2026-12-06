import { Star } from "lucide-react";
import { listApprovedTestimonials } from "@/services/testimonial.service";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";

/**
 * Landing testimonials — server component. Renders ONLY admin-approved testimonials and
 * renders nothing at all when there are none, so the page never shows empty or fabricated
 * proof (ADR 0001).
 */
export async function TestimonialsSection() {
  const testimonials = await listApprovedTestimonials();
  if (testimonials.length === 0) return null;

  // Structured data built ONLY from these same real, approved testimonials — same honesty
  // guard as the visual section above (ADR 0001), so the markup can never describe reviews that
  // aren't actually shown to visitors. aggregateRating is included only when at least one
  // testimonial actually has a star rating (rating is optional per testimonial).
  const rated = testimonials.filter((t) => t.rating != null);
  const reviewJsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Accora Academy",
    review: testimonials.map((t) => ({
      "@type": "Review",
      author: { "@type": "Person", name: t.name },
      reviewBody: t.quote,
      ...(t.rating != null ? { reviewRating: { "@type": "Rating", ratingValue: t.rating, bestRating: 5 } } : {}),
    })),
    ...(rated.length > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: (rated.reduce((sum, t) => sum + (t.rating ?? 0), 0) / rated.length).toFixed(1),
            reviewCount: rated.length,
            bestRating: 5,
          },
        }
      : {}),
  };

  return (
    <section className="py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewJsonLd) }} />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">What learners say</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Real feedback from people preparing with Accora Academy
          </p>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <RevealOnScroll key={t.id} delay={i * 0.08}>
              <figure className="h-full rounded-3xl border bg-card p-6 shadow-sm backdrop-blur-md">
                {t.rating != null && (
                  <div
                    className="flex gap-1"
                    role="img"
                    aria-label={`Rated ${t.rating} out of 5`}
                  >
                    {Array.from({ length: t.rating }).map((_, s) => (
                      <Star key={s} className="h-4 w-4 fill-primary text-primary" aria-hidden="true" />
                    ))}
                  </div>
                )}
                <blockquote className="mt-4 text-sm text-muted-foreground">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                  >
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-foreground">{t.name}</div>
                    <div className="text-sm text-muted-foreground">{t.role}</div>
                  </div>
                </figcaption>
              </figure>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
