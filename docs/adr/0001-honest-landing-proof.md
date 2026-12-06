---
status: accepted
---

# Marketing landing shows only honest, verifiable proof

The marketing landing (`app/page.tsx`, `components/landing/`) originally shipped fabricated social proof — invented "10K+ students / 95% pass rate / 50+ countries" stats and invented named testimonials with 5-star ratings. We decided the landing will never present fabricated stats or endorsements as genuine, because fake proof is a legal exposure (endorsements are regulated, e.g. FTC) and destroys credibility the moment a visitor spots it — the opposite of the page's purpose.

## Consequences

- The hero stat band uses **capability signals** (counts verifiable from real content — certifications, topics, questions) instead of popularity/outcome claims. No "pass rate" claim, since the app cannot observe whether a user passed the real certification exam.
- Testimonials are **real, admin-approved content** backed by a `Testimonial` model and managed in the admin dashboard — never hardcoded invented people. The landing testimonials section **auto-hides when there are no approved testimonials**, so the page shows nothing rather than something fake.
- The AI tutor demo shows a **clearly-labeled curated sample answer**, not a fabricated "live" response.

## Considered alternatives

- *Keep placeholders until launch* — rejected: too easy for fake content to reach a live public page.
- *Auto-publish real user reviews* — rejected: publishes a real person's name and words without explicit consent, plus spam/quality risk. A human approves every public testimonial.
