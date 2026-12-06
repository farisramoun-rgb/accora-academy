import { z } from "zod";
import { FAQ_ITEMS } from "@/constants/pricing";

/**
 * Pure section content schemas + editor field metadata. No component imports here,
 * so this module is safe to import from both server (PageRenderer, API routes) and
 * client (the admin editor) code. Component binding lives in `registry.tsx`.
 */

// ---- Zod content schemas (one per section type) ----

const ctaSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

export const heroSchema = z.object({
  badge: z.string(),
  headlineTop: z.string().min(1),
  headlineHighlight: z.string().min(1),
  subtitle: z.string(),
  primaryCta: ctaSchema,
  secondaryCta: ctaSchema,
  stats: z.array(z.object({ value: z.string(), label: z.string() })),
});

/** Icon keys editors may choose from; mapped to lucide components in the Features view. */
export const FEATURE_ICONS = [
  "Bot",
  "BookOpen",
  "FileText",
  "BarChart3",
  "Lightbulb",
  "Shield",
] as const;

export const featuresSchema = z.object({
  heading: z.string().min(1),
  subtitle: z.string(),
  items: z.array(
    z.object({
      icon: z.enum(FEATURE_ICONS),
      title: z.string().min(1),
      description: z.string(),
    })
  ),
});

// Plans themselves come from constants/pricing.ts; only the copy is editable here.
export const pricingSchema = z.object({
  heading: z.string().min(1),
  subtitle: z.string(),
});

export const testimonialsSchema = z.object({
  heading: z.string().min(1),
  subtitle: z.string(),
  items: z.array(
    z.object({
      name: z.string().min(1),
      role: z.string(),
      content: z.string(),
      rating: z.number().int().min(1).max(5),
    })
  ),
});

// Interactive AI-tutor demo. The reply is a canned/sample string; wiring a live model is
// out of scope, so only the surrounding copy is editable.
export const demoSchema = z.object({
  heading: z.string().min(1),
  subtitle: z.string(),
  greeting: z.string(),
  placeholder: z.string(),
  sampleReply: z.string(),
});

export const faqSchema = z.object({
  heading: z.string().min(1),
  subtitle: z.string(),
  items: z.array(
    z.object({
      question: z.string().min(1),
      answer: z.string(),
    })
  ),
});

export type HeroContent = z.infer<typeof heroSchema>;
export type FeaturesContent = z.infer<typeof featuresSchema>;
export type PricingContent = z.infer<typeof pricingSchema>;
export type TestimonialsContent = z.infer<typeof testimonialsSchema>;
export type DemoContent = z.infer<typeof demoSchema>;
export type FaqContent = z.infer<typeof faqSchema>;

export type SectionType =
  | "hero"
  | "features"
  | "demo"
  | "pricing"
  | "testimonials"
  | "faq";

// ---- Editor field metadata (drives the admin form) ----

export type FieldDef =
  | { kind: "text"; key: string; label: string }
  | { kind: "textarea"; key: string; label: string }
  | { kind: "number"; key: string; label: string }
  | { kind: "select"; key: string; label: string; options: readonly string[] }
  | { kind: "group"; key: string; label: string; fields: FieldDef[] }
  | { kind: "list"; key: string; label: string; itemFields: FieldDef[] };

export interface SectionMeta {
  label: string;
  schema: z.ZodType<Record<string, unknown>>;
  defaults: Record<string, unknown>;
  fields: FieldDef[];
}

// Typed default content per section — single source of truth, reused by the components
// (as fallback props), the default page config, and the seed script.
export const HERO_DEFAULTS: HeroContent = {
  badge: "🚀 AI-Powered Accounting Education",
  headlineTop: "Master Accounting.",
  headlineHighlight: "Pass Your Exam.",
  subtitle:
    "Your AI-powered partner for CPA, CMA, ACCA and more. Practice smarter, not harder, with personalized study plans and instant explanations.",
  primaryCta: { label: "Start for free", href: "/register" },
  secondaryCta: { label: "Watch demo", href: "/features" },
  // No fabricated popularity/outcome stats (ADR 0001). The real landing hero uses honest
  // capability signals counted from content; this CMS default ships with none.
  stats: [],
};

export const FEATURES_DEFAULTS: FeaturesContent = {
  heading: "Everything you need to succeed",
  subtitle: "Powerful features designed to help you study smarter and pass your exams.",
  items: [
    { icon: "Bot", title: "AI Tutor", description: "Get instant explanations, practice questions, and personalized study guidance from our AI-powered tutor." },
    { icon: "BookOpen", title: "Comprehensive Study Material", description: "Access thousands of lessons, topics, and practice materials covering all major accounting certifications." },
    { icon: "FileText", title: "Mock Exams", description: "Practice with realistic exam simulations that mirror the actual certification tests." },
    { icon: "BarChart3", title: "Progress Analytics", description: "Track your progress with detailed analytics, identifying strengths and areas for improvement." },
    { icon: "Lightbulb", title: "Smart Flashcards", description: "AI-generated flashcards with spaced repetition to optimize your memory retention." },
    { icon: "Shield", title: "Verified Content", description: "All content reviewed by certified professionals to ensure accuracy and relevance." },
  ],
};

export const PRICING_DEFAULTS: PricingContent = {
  heading: "Simple, transparent pricing",
  subtitle: "Choose the plan that works for you",
};

export const TESTIMONIALS_DEFAULTS: TestimonialsContent = {
  heading: "What learners say",
  subtitle: "Real feedback from people preparing with Accora Academy",
  // No invented testimonials (ADR 0001). Real testimonials are admin-approved via the
  // Testimonial model; this CMS default ships empty so nothing fabricated can render.
  items: [],
};

export const DEMO_DEFAULTS: DemoContent = {
  heading: "Try our AI tutor",
  subtitle: "Experience the power of AI-driven learning",
  greeting: "Hello! I'm your AI accounting tutor. How can I help you today?",
  placeholder: "Ask about accounting concepts…",
  sampleReply:
    "Great question! Let me explain that concept for you. In accounting, this relates to the fundamental principles of...",
};

export const FAQ_DEFAULTS: FaqContent = {
  heading: "Frequently asked questions",
  subtitle: "Everything you need to know about Accora Academy",
  items: FAQ_ITEMS.map((item) => ({ question: item.question, answer: item.answer })),
};

export const SECTION_META: Record<SectionType, SectionMeta> = {
  hero: {
    label: "Hero",
    schema: heroSchema,
    defaults: HERO_DEFAULTS,
    fields: [
      { kind: "text", key: "badge", label: "Badge" },
      { kind: "text", key: "headlineTop", label: "Headline (line 1)" },
      { kind: "text", key: "headlineHighlight", label: "Headline (highlighted)" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
      {
        kind: "group",
        key: "primaryCta",
        label: "Primary button",
        fields: [
          { kind: "text", key: "label", label: "Label" },
          { kind: "text", key: "href", label: "Link" },
        ],
      },
      {
        kind: "group",
        key: "secondaryCta",
        label: "Secondary button",
        fields: [
          { kind: "text", key: "label", label: "Label" },
          { kind: "text", key: "href", label: "Link" },
        ],
      },
      {
        kind: "list",
        key: "stats",
        label: "Stats",
        itemFields: [
          { kind: "text", key: "value", label: "Value" },
          { kind: "text", key: "label", label: "Label" },
        ],
      },
    ],
  },
  features: {
    label: "Features",
    schema: featuresSchema,
    defaults: FEATURES_DEFAULTS,
    fields: [
      { kind: "text", key: "heading", label: "Heading" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
      {
        kind: "list",
        key: "items",
        label: "Features",
        itemFields: [
          { kind: "select", key: "icon", label: "Icon", options: FEATURE_ICONS },
          { kind: "text", key: "title", label: "Title" },
          { kind: "textarea", key: "description", label: "Description" },
        ],
      },
    ],
  },
  pricing: {
    label: "Pricing",
    schema: pricingSchema,
    defaults: PRICING_DEFAULTS,
    fields: [
      { kind: "text", key: "heading", label: "Heading" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
    ],
  },
  testimonials: {
    label: "Testimonials",
    schema: testimonialsSchema,
    defaults: TESTIMONIALS_DEFAULTS,
    fields: [
      { kind: "text", key: "heading", label: "Heading" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
      {
        kind: "list",
        key: "items",
        label: "Testimonials",
        itemFields: [
          { kind: "text", key: "name", label: "Name" },
          { kind: "text", key: "role", label: "Role" },
          { kind: "textarea", key: "content", label: "Quote" },
          { kind: "number", key: "rating", label: "Rating (1-5)" },
        ],
      },
    ],
  },
  demo: {
    label: "AI Tutor Demo",
    schema: demoSchema,
    defaults: DEMO_DEFAULTS,
    fields: [
      { kind: "text", key: "heading", label: "Heading" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
      { kind: "textarea", key: "greeting", label: "Assistant greeting" },
      { kind: "text", key: "placeholder", label: "Input placeholder" },
      { kind: "textarea", key: "sampleReply", label: "Sample reply" },
    ],
  },
  faq: {
    label: "FAQ",
    schema: faqSchema,
    defaults: FAQ_DEFAULTS,
    fields: [
      { kind: "text", key: "heading", label: "Heading" },
      { kind: "textarea", key: "subtitle", label: "Subtitle" },
      {
        kind: "list",
        key: "items",
        label: "Questions",
        itemFields: [
          { kind: "text", key: "question", label: "Question" },
          { kind: "textarea", key: "answer", label: "Answer" },
        ],
      },
    ],
  },
};

export const SECTION_TYPES = Object.keys(SECTION_META) as SectionType[];
