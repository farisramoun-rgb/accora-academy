# Accora Academy — Platform Overview

> This document describes what is actually built and working in the codebase as of this
> writing. Every feature listed here has been verified against the real implementation — no
> aspirational or planned-but-unbuilt functionality is included unless explicitly marked
> **(Not yet built)**.

## What it is

Accora Academy is an AI-powered exam-prep platform for professional accounting
certifications. It combines a structured curriculum, a real AI tutor, and a full mock-exam
system with genuine progress analytics, built on Next.js 16, Prisma/PostgreSQL, and OpenAI.

## Certifications covered

Three real, database-backed certifications — not a placeholder list:

| Cert | Sections | Study Time | Difficulty | Pass Rate | Eligibility |
|---|---|---|---|---|---|
| **CPA** — Certified Public Accountant | AUD, FAR, REG, + Discipline | ~400 hrs | Hard | ~50% | Bachelor's + 150 credit hours (varies by state) |
| **CMA** — Certified Management Accountant | Part 1, Part 2 | ~300 hrs | Medium | ~45% | Bachelor's + 2 years relevant experience |
| **ACCA** — Association of Chartered Certified Accountants | Applied Knowledge, Applied Skills, Strategic Professional | ~2,000 hrs | Hard | ~50% | Open entry; exemptions available with a degree |

Every "Start Learning" path leads to real curriculum content for these three — no
certification is advertised that isn't actually offered.

## Core features

### AI Tutor (`/ai`)
Five tabs, real `gpt-4o-mini` calls (not templated) for Chat, Explain, Practice, Study Plan,
and Review:
- **Chat** — free-form Q&A with topic-context-aware prompting, admin-defined per-certification
  guardrails, image attachment (vision), voice input (browser speech-to-text), and saved/
  resumable session history.
- **Explain** — structured breakdown of any concept (definition, key principles, examples,
  common mistakes, exam tips) via a dedicated endpoint.
- **Practice** — AI-generated practice problems with step-by-step solutions.
- **Study Plan** — generates a weekly plan built from your *real* weak-area data.
- **Review** — lists real weak topics (from scored quick-checks) with one-click "Discuss with
  AI."
- **Honesty note:** Practice/Study Plan/Review share the same underlying chat endpoint and
  system prompt as Chat — the differentiation is in the pre-filled prompt and (for Study
  Plan/Review) the real data injected into it, not a distinct model behavior per tab.
- Sidebar: Quick Actions, Recent Chats, and Study Insights (rule-based math over real usage
  data, explicitly not a live AI call).
- Plan limits: Free 5 messages/day · Starter 10/month · Pro and above unlimited.

### Study (`/study`)
- Multi-certification tabs, real progress summary (completion %, study time, avg score,
  topics mastered), and a "Continue" button to the next incomplete topic.
- Course content browser — book → chapter → topic accordion or grid view, with search and
  status filtering.
- Study Plan card (editable daily/weekly goals + target exam date), Weak Areas, Study
  Suggestions, and Bookmarks.
- Chapter pages: resource list + real offline access (service-worker caching, plan-gated).
- Topic/lesson pages: real Markdown lesson content, meta cards (exam weight, learning time,
  question range, TBS chance), a Learning Objective callout, color-coded insight cards
  (Analogy / CPA Insight / Common Mistake / Exam Insight), attachments, an inline Quick Check
  quiz, personal Notes, real text-to-speech (plan-gated), an English/Arabic language toggle
  (plan-gated, honestly falls back to English when no translation exists yet), a
  topic-scoped AI Tutor side panel, and Previous/Next navigation.

### Mock Exams (`/exams`)
- **Generate** — custom exam by topic/section, with a real question-pool-size count (not
  hardcoded); the custom builder itself is Pro+ gated.
- **Templates** — pre-built exam configs with real question sampling and section weighting,
  plus an "adaptive difficulty" mode (a documented, transparent heuristic that biases the
  easy/medium/hard mix off your last-5-attempt average — not live in-exam adaptivity).
- **Taking an exam** — real questions, a real live countdown timer with auto-submit at
  time-up, per-question timing, and a working question navigator.
- **Results & review** — full per-question breakdown (your answer vs. correct, explanation,
  distractor rationale), time-vs-pace, topic breakdown (Pro+), and a flag-for-review button.
- **Pass probability** (Pro+) — computed from real attempt history, but explicitly a linear
  heuristic in the code (`50 + (avgScore-70)×1.5 - weakTopics×3`, clamped 5–95%), labeled in
  the UI as "a study estimate, not a guarantee."
- **Flagged questions & history** — real persistence, Pro+ gated.
- Plan limits: Free 1 exam/0 retakes · Starter 2 exams/1 retake · Pro and above unlimited.

### Progress Analytics (`/progress`)
- Hero readiness ring + stat tiles, Exam Readiness (predicted score blending topic
  completion/accuracy/mock scores, plus a "days to ready" pace heuristic), a Weakness
  Heatmap, Today's Plan & Activity, Problem Stats (including real weakest-topic breakdown),
  Mock Exam History, AI Insights (rule-based, not a live model call), and an Achievements
  panel.
- Chapter mastery breakdown and mock-exam pass probability are real Pro+-gated features,
  enforced server-side (the underlying numbers never reach the response for a non-entitled
  plan) — shown with a locked state on lower tiers, not silently hidden.
- Every "smart-sounding" number in this section (readiness score, days-to-ready, pass
  probability, today's plan) is a documented heuristic in the code, never presented as a
  statistical model.

### Certifications pages
- `/certifications` — filter by difficulty, sort by hours/pass rate, and a side-by-side
  compare table, all driven by real data.
- `/certifications/[slug]` — a per-certification detail page with the real curriculum outline
  (book → chapter → topic titles, published content only) and an auth-aware "Start Learning"
  CTA.

## Plans & pricing

Five real, entitlement-enforced plans (`lib/stripe.ts` is the single source of truth — the
public pricing page and the actual entitlement checks read from the same config, so pricing
copy can't drift from what's enforced):

| | Free | Starter | Pro | Elite | Unlimited |
|---|---|---|---|---|---|
| Price | $0 | $39/mo | $79/mo | $129/mo | $199/mo |
| Certifications | 1 section (5 topics) | 1 section | 1 full cert | 3 certs | All |
| Content language | English | English | English | English + Arabic | English + Arabic |
| AI tutor messages | 5/day | 10/month | Unlimited | Unlimited | Unlimited |
| Mock exam access | 1 exam | 2 exams | Unlimited | Unlimited | Unlimited |
| Mock exam retakes | 0 | 1 | Unlimited | Unlimited | Unlimited |
| Question pool | 30 | 500 | Unlimited | Unlimited | Unlimited |
| Custom quiz builder | ❌ | ❌ | ✅ | ✅ | ✅ |
| Problem review & flagging | ❌ | ❌ | ✅ | ✅ | ✅ |
| Adaptive difficulty | ❌ | ❌ | ✅ | ✅ | ✅ |
| Chapter mastery breakdown | ❌ | ❌ | ✅ | ✅ | ✅ |
| Pass probability | ❌ | ❌ | ✅ | ✅ | ✅ |
| Offline access | ❌ | ❌ | ❌ | ✅ | ✅ |
| Text-to-speech | ❌ | ❌ | ✅ | ✅ | ✅ |
| Ticket priority | Normal | Normal | Normal | High | High |
| Dedicated support agent | ❌ | ❌ | ❌ | ❌ | ✅ (display-only — see note) |

All 14 of these entitlement fields were individually verified to be actually enforced in
code, not just defined in config — with one caveat: "dedicated support agent" only gates
whether an assigned agent's name is *shown*; there's no automatic assignment mechanism tied
to the flag.

## Marketing site

- **Homepage** — hero with a certification "orbit" graphic (click a satellite to preview
  AI Tutor / Progress / Mock Exams / Study), How It Works, a product-preview section, Demo,
  Pricing, Testimonials (real, admin-approved only — the section disappears entirely when
  none are approved, never shows fabricated social proof), FAQ, final CTA.
- **About** (`/about`) — honest positioning (real problem/solution framing, real capability
  stats, three real differentiators, mission pull-quote, CTA). No fabricated founder story,
  team bios, or user-count stats — none exist to draw from.
- **Contact** (`/contact`) — a real, working contact form. Submissions are persisted to the
  database (`ContactMessage`) and trigger a real confirmation email via Resend. Includes
  verified self-serve shortcuts (change plan, switch certification, forgot password) that
  link to the actual pages that handle them.
- **Pricing** (`/pricing`) — plan cards plus a full feature-comparison matrix, every cell
  sourced directly from the live `PLANS` config.
- 6-theme system (Light/Dark/Ocean/Forest/Sunset/Midnight), each with its own font family,
  applied site-wide including the dashboard.

## Admin

- `/admin/monetization` — manage pricing plans (the same rows the public pricing page reads).
- `/admin/curriculum`, `/admin/topics` — manage certifications, books, chapters, topics.
- `/admin/questions` — manage the exam question bank.
- `/admin/exam-templates` — manage the pre-built mock exam templates.
- `/admin/testimonials` — approve/unapprove/reorder testimonials before they can appear
  publicly (the real gate behind the homepage's honest-or-nothing testimonials section).
- `/admin/landing` — the in-progress landing-page CMS (section content editor; not yet wired
  to the live homepage, which still renders from hardcoded components).
- `/admin/users` — manage users and subscriptions.
- `/admin/analytics` — platform usage analytics.
- `/admin/moderation`, `/admin/compliance`, `/admin/ai-oversight` — content moderation,
  compliance, and AI-usage oversight tooling.
- Support ticket queue, backed by the same `ticketPriority` entitlement used on the pricing
  matrix.

## Tech stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui ·
Prisma 5 · PostgreSQL (Neon) · NextAuth · OpenAI (`gpt-4o-mini`) · Resend (transactional
email) · Stripe (billing) · Recharts (progress charts) · Framer Motion (motion, respecting
`prefers-reduced-motion` throughout).

## Known gaps (intentionally not overstated)

- **AI video generation** — the UI exists but the backend is a non-functional stub; it
  returns a static "coming soon" message rather than generating anything.
- **Live/anonymous AI chat on the marketing site** — the homepage "Demo" is a curated sample
  reply, clearly labeled as such, not a live model connection (deliberate scope decision, not
  a bug).
- **Arabic UI/RTL for the marketing chrome** — study *content* is bilingual on Elite/
  Unlimited, but there's no site-wide interface language toggle; this would require real
  i18n/RTL infrastructure that doesn't exist yet.
