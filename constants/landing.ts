import { SECTION_META, type SectionType } from "@/components/landing/schemas";

export interface DefaultSection {
  type: SectionType;
  content: Record<string, unknown>;
}

/**
 * The default "home" page composition. Used both to seed the PageSection table and as
 * the render-time fallback when the database has no rows for a page. Content comes from
 * each type's registered defaults so there is a single source of truth.
 */
export const DEFAULT_HOME_SECTIONS: DefaultSection[] = [
  { type: "hero", content: SECTION_META.hero.defaults },
  { type: "features", content: SECTION_META.features.defaults },
  { type: "demo", content: SECTION_META.demo.defaults },
  { type: "pricing", content: SECTION_META.pricing.defaults },
  { type: "testimonials", content: SECTION_META.testimonials.defaults },
  { type: "faq", content: SECTION_META.faq.defaults },
];
