import type { ComponentType } from "react";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { Pricing } from "@/components/landing/pricing";
import { Testimonials } from "@/components/landing/testimonials";
import { Demo } from "@/components/landing/demo";
import { FAQ } from "@/components/landing/faq";
import { SECTION_META, type SectionType } from "@/components/landing/schemas";

/**
 * Binds each section type to its rendering component. Kept separate from `schemas.ts`
 * so the (client-safe) schemas/field metadata can be imported without pulling in
 * component modules. Only the server-side PageRenderer needs this file.
 */
type SectionEntry = {
  label: string;
  // Content is validated by the type's zod schema before this runs, so `any` here is
  // deliberate — the parsed data matches the component's props by construction.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: ComponentType<any>;
};

export const SECTION_REGISTRY: Record<SectionType, SectionEntry> = {
  hero: { label: SECTION_META.hero.label, component: Hero },
  features: { label: SECTION_META.features.label, component: Features },
  demo: { label: SECTION_META.demo.label, component: Demo },
  pricing: { label: SECTION_META.pricing.label, component: Pricing },
  testimonials: { label: SECTION_META.testimonials.label, component: Testimonials },
  faq: { label: SECTION_META.faq.label, component: FAQ },
};
