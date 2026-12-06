import { Star } from "lucide-react";
import { TESTIMONIALS_DEFAULTS, type TestimonialsContent } from "@/components/landing/schemas";

export function Testimonials(props: Partial<TestimonialsContent> = {}) {
  const { heading, subtitle, items } = { ...TESTIMONIALS_DEFAULTS, ...props };
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{subtitle}</p>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-3">
          {items.map((testimonial) => (
            <div
              key={testimonial.name}
              className="rounded-xl border bg-card p-6 shadow-sm"
            >
              <div className="flex gap-1" role="img" aria-label={`Rated ${testimonial.rating} out of 5`}>
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-4 w-4 fill-primary text-primary"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                &ldquo;{testimonial.content}&rdquo;
              </p>
              <div className="mt-6 flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-muted" />
                <div>
                  <div className="font-medium">{testimonial.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {testimonial.role}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
