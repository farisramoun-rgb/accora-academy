# Spec: Marketing Landing Refresh

> Status: ready-for-agent
> Domain vocabulary: see `CONTEXT.md`. Content policy: see `docs/adr/0001-honest-landing-proof.md`.

## Problem Statement

A prospective learner lands on the public marketing landing and is asked to trust the product enough to register. Today the page works against itself:

- It shows **fabricated popularity stats** ("10K+ Students", "95% Pass Rate", "50+ Countries") and **invented testimonials** (named people, uniform 5-star ratings, empty avatars). If a visitor senses any of it is fake, every genuine claim on the page becomes suspect — and fabricated endorsements are a legal exposure.
- It never shows the visitor **what they'd actually do** in the product (the flow), only a list of features.
- Despite CPA/CMA/ACCA being the core hook, **no section owns the certifications**.
- The AI tutor "demo" replies with a single hardcoded string regardless of input, which reads as fake rather than as proof.
- A visitor who scrolls the whole page has **no final call to action** before the footer.
- The page is entirely static — no motion — and reads as less premium than the product it sells.

The net effect: the page under-converts and under-earns trust.

## Solution

Refresh the marketing landing into an honest, higher-converting, more premium page — without ever presenting fabricated proof.

- Replace the fabricated **Hero stat band** with an honest **capability-signal** band (counts verifiable from real content), including a count-up animation.
- Replace hardcoded fake testimonials with a **real, admin-approved testimonial pipeline**: testimonials live in the database, are curated and approved by an admin, and the landing renders only approved ones — auto-hiding the section when there are none, so the page never shows fake or empty proof.
- Relabel the AI tutor **Demo** as a clearly-marked curated sample answer (no live anonymous AI endpoint in this scope).
- Add three funnel-closing sections: **How It Works**, **Certifications**, and a **Final CTA** band.
- Apply a premium, expressive motion pass (animated gradient hero, staggered reveals, count-up), gated behind `prefers-reduced-motion`.

Resulting section order:
`Navbar → Hero → How It Works → Features → Demo → Certifications → Pricing → Testimonials → FAQ → Final CTA → Footer`

## User Stories

1. As a prospective learner, I want the headline stats to reflect something real about the product, so that I can trust the rest of the page.
2. As a prospective learner, I want to see which certifications are covered (CPA, CMA, ACCA), so that I can tell immediately whether the product is for my exam.
3. As a prospective learner, I want to understand what I would actually do in the product (pick certification → study with AI → practice mock exams → track progress), so that I know what I'm signing up for.
4. As a prospective learner, I want to see a realistic example of the AI tutor's answer, so that I can judge its quality before registering.
5. As a prospective learner, I want the AI tutor example to be honestly labeled as a sample, so that I'm not misled into thinking it's a live conversation.
6. As a prospective learner, I want to read testimonials from real people, so that I can trust the social proof.
7. As a prospective learner, I want a clear "Start for free" call to action after I've read the whole page, so that I can act at the moment I'm convinced.
8. As a prospective learner, I want the page to feel modern and polished, so that the product feels credible and worth paying for.
9. As a prospective learner who prefers reduced motion, I want animations to respect that preference, so that the page is comfortable and accessible for me.
10. As a returning visitor comparing options, I want to see what each certification path covers, so that I can decide which plan fits me.
11. As an admin, I want to add a testimonial (person's name, role/certification, quote, rating), so that I can showcase real learner feedback.
12. As an admin, I want to edit an existing testimonial, so that I can fix typos or update a role.
13. As an admin, I want to delete a testimonial, so that I can remove one that is no longer appropriate.
14. As an admin, I want a testimonial to appear on the landing only after I approve it, so that nothing is published publicly without my review and the person's consent.
15. As an admin, I want to unapprove (hide) a previously-approved testimonial, so that I can pull it from the landing without deleting it.
16. As an admin, I want to control the order testimonials appear in, so that I can lead with the strongest ones.
17. As an admin, I want my testimonial changes recorded in the audit log, so that there's a trail of who published what.
18. As a business owner, I want the landing to never display fabricated stats or endorsements, so that we avoid legal exposure and preserve credibility.
19. As a business owner, I want the testimonials section to disappear entirely when there are no approved testimonials, so that the page never shows empty or placeholder proof.
20. As a developer, I want the testimonial behavior (approval gating, ordering) covered by tests at a single service seam, so that the honesty guarantees can't silently regress.

## Implementation Decisions

### Content policy (binding — see ADR 0001)
- The landing shows only **honest, verifiable proof**. No fabricated **popularity/vanity stats**, no invented testimonials.
- No **pass-rate** claim: the product records practice `ExamAttempt` scores but cannot observe whether a learner passed the real certification exam, so the figure is not substantiable.

### Hero stat band
- Replace the three fabricated figures with **capability signals** derived from real content (e.g. certifications covered, topics, practice questions available). Values are hardcoded to real current counts (counted from seeded/production content at build time), not live-queried, and carry no popularity/outcome claim.
- Add a count-up animation on these figures, gated behind `prefers-reduced-motion`.

### Testimonials — data-backed, admin-approved pipeline
- **New `Testimonial` model** (Prisma) with, at minimum: `id`, `name`, `role` (e.g. "CPA Candidate"), `quote`, `rating` (int, nullable), `approved` (boolean, default `false`), `order`/sort field, `createdAt`, `updatedAt`. Requires a migration.
- **Service seam** `services/testimonial.service.ts` — the single behavioral seam. Exposes:
  - `listApprovedTestimonials()` — approved only, ordered; used by the marketing landing.
  - `listAllTestimonials()` — used by the admin dashboard.
  - `createTestimonial`, `updateTestimonial`, `deleteTestimonial`, and approval toggling (`approved`).
- **Admin API routes** follow the existing convention: `app/api/admin/testimonials/route.ts` (GET list, POST create) and `app/api/admin/testimonials/[id]/route.ts` (PATCH update/approve, DELETE). Each: `requireAdminSession()` → validate → delegate to the service → `logAudit` → return `{ data }` with appropriate status. Thin wrappers, mirroring `app/api/admin/announcements/route.ts`.
- **Admin dashboard page** under `app/admin/` (a form over the API): list all testimonials, create/edit, approve/unapprove, delete, reorder.
- **Landing testimonials section** is a server component that calls `listApprovedTestimonials()`. If the result is empty, the section renders nothing (no heading, no placeholder).
- **Publishing model:** admin-approved only. No auto-publish of real user content (avoids publishing a person's name/words without explicit consent).

### Demo section
- Keep the interactive chat UI but present a **curated, clearly-labeled sample answer** — no live anonymous AI endpoint. Labeling must make clear it is an example, not a live session.

### New sections (presentational/static)
- **How It Works:** a 3–4 step walkthrough — Pick your certification → Study with AI → Practice mock exams → Track progress.
- **Certifications:** a dedicated section naming CPA, CMA, ACCA and what each covers.
- **Final CTA:** a full-width "Start for free" band placed immediately before the footer.

### Motion pass
- Premium/expressive direction using the already-installed `framer-motion`: animated gradient hero, staggered section/card reveals on scroll, count-up on the stat band.
- **All motion gated behind `prefers-reduced-motion`** — this is an accessibility floor, not a style option.

## Testing Decisions

- **What makes a good test here:** it asserts external behavior of the testimonial service, not implementation details. Specifically: only `approved` testimonials are returned by `listApprovedTestimonials()`; ordering is respected; approving/unapproving changes visibility; and an empty approved set is representable (so the landing can hide the section).
- **Single seam:** `services/testimonial.service.ts`. The admin API routes, admin UI, and landing section are thin wrappers and are **not** separately unit-tested. The presentational sections (Hero band, How It Works, Certifications, Final CTA, Demo relabel) and the motion pass have no behavioral seam and are out of scope for automated tests.
- **Key guarantee to lock:** an unapproved testimonial never appears in `listApprovedTestimonials()`, and an empty approved set is returned cleanly (drives the landing auto-hide).
- **Prior art:** none — the repo currently has **no test framework and no tests**. This spec introduces **Vitest** (standard for Next + TypeScript) and establishes the pattern of testing the service layer against a test database. Because services (e.g. `compliance.service.ts`) already encapsulate the DB-touching logic, they are the natural and only unit under test.

## Out of Scope

- The **dashboard home** (`app/(dashboard)/home/page.tsx`) — this refresh is the marketing landing only.
- A **live, anonymous AI tutor** on the landing (token cost + abuse hardening is a separate, deliberate task).
- **Auto-publishing** real user reviews to the landing (rejected on consent/quality grounds).
- A full **design-system overhaul** (typography/color/component restyle beyond this page).
- **Live-computed** marketing stats wired to the production DB — the capability band is hardcoded to real values this pass.
- Collecting or displaying a **pass-rate** metric.

## Further Notes

- The word "homepage" is ambiguous in this project and is avoided; this spec concerns the **marketing landing**. See `CONTEXT.md`.
- Current content is dev/seed-scale (3 certifications: CPA, CMA, ACCA; a few chapters/topics; a handful of questions), which is why capability signals — not popularity stats — carry the Hero. When real traction exists, a popularity/vanity stat band and real testimonials can slot into the layout with minimal rework.
- Suggested build order: (1) `Testimonial` model + migration, (2) service + admin API + admin page, (3) landing testimonials section with auto-hide, (4) Hero capability band, (5) new static sections, (6) Demo relabel, (7) motion pass.
