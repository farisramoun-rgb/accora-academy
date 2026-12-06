# my-app

An AI-powered study/exam-prep platform for accounting certifications (CPA, CMA, ACCA). This glossary pins down the language of the product so terms mean one thing across code, design, and copy.

## Language

### Surfaces

**Marketing landing**:
The public, logged-out page at `app/page.tsx` whose job is to convert visitors into registered users. Composed of section components in `components/landing/`.
_Avoid_: homepage (ambiguous — see below)

**Dashboard home**:
The logged-in learner's daily landing page at `app/(dashboard)/home/page.tsx` (streak, statistics, quick actions, achievements).
_Avoid_: homepage (ambiguous)

**Homepage**:
Ambiguous — never use unqualified. Say _marketing landing_ or _dashboard home_.

### Landing proof & trust

**Capability signal**:
A trust element on the marketing landing that states something the product genuinely is or offers (e.g. "CPA · CMA · ACCA", "AI tutor", "N practice questions"). Verifiable from real content.
_Avoid_: stat, metric (when the thing isn't a real measured count)

**Popularity stat / vanity stat**:
A trust element that claims adoption or outcomes (user counts, "95% pass rate", countries). Only permitted when backed by real, verifiable data — never fabricated.
_Avoid_: social proof (imprecise)

**Hero stat band**:
The 3-up row of figures directly under the hero headline. Currently holds fabricated popularity stats; being replaced with honest capability counts. Lives inside the hero section's `stats` content, editable in the landing editor.

### Landing rendering (the real architecture)

**Page section**:
A single ordered, admin-editable block of the marketing landing (`PageSection` model): a `type`, JSON `content` validated against that type's schema, an `order`, and `isVisible`. The canonical landing (`app/(marketing)/page.tsx`) renders the visible sections for page `"home"` via `getPageSections`.
_Avoid_: block, widget

**Section type**:
The kind of a page section (`hero`, `features`, `demo`, `pricing`, `testimonials`, `faq`, …). Each has a zod content schema, typed defaults, editor field metadata (`SECTION_META` in `components/landing/schemas.ts`), and a bound component (`registry`).

**Landing editor**:
The admin surface (`components/admin/landing-editor.tsx` + `app/api/admin/landing/route.ts`) for creating, editing, reordering, and showing/hiding page sections. This is where testimonials are curated — testimonials are **items inside the testimonials section's content**, not a standalone model.

**Auto-hide (empty section)**:
The rule that a section carrying no real content (e.g. a testimonials section with an empty `items` list) is not shown on the landing — so the page never displays empty or placeholder proof.
