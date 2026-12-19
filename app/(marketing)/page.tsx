import type { Metadata } from "next";
import { HeroSection } from "@/components/landing/hero-section";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Demo } from "@/components/landing/demo";
import { Pricing } from "@/components/landing/pricing";
import { TestimonialsSection } from "@/components/landing/testimonials-section";
import { FAQ } from "@/components/landing/faq";
import { FAQ_DEFAULTS } from "@/components/landing/schemas";
import { FinalCta } from "@/components/landing/final-cta";

const TITLE = "Accora Academy | AI-Powered CPA & CMA Exam Prep";
const DESCRIPTION =
  "Master CPA, CMA and more with AI-guided study plans, instant explanations, and adaptive practice exams. Prepare for your accounting certification with Accora Academy.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/logo.png"],
  },
};

// Force-dynamic: the persistent ISR cache would otherwise keep serving pages rendered
// before a certification was hidden (see lib/certifications.ts).
export const dynamic = "force-dynamic";

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_DEFAULTS.items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

// Navbar and Footer are provided by app/(marketing)/layout.tsx.
export default function MarketingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <HeroSection />
      <HowItWorks />
      <Demo />
      <Pricing />
      <TestimonialsSection />
      <FAQ />
      <FinalCta />
    </>
  );
}
