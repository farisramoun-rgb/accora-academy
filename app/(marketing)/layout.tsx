import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Playfair_Display } from "next/font/google";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { MarketingShell } from "@/components/landing/marketing-shell";

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["600", "700"],
  variable: "--font-playfair",
  // Only the dark/midnight ("Neural Noir") marketing themes use Playfair (`font-display`), so it
  // should not be preloaded for the default light theme where it would be four unused woff2 files.
  preload: false,
});

export const metadata: Metadata = {
  title: "Accora Academy",
  description: "AI-powered accounting certification preparation",
};

interface MarketingLayoutProps {
  children: ReactNode;
}

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";

// Real, verifiable fields only (name/url/logo/description) — no `sameAs` social links, since
// none exist anywhere else on the site (checked the footer); adding invented profile URLs would
// be exactly the kind of fabricated signal this project's no-fabrication policy exists to avoid.
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "Accora Academy",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: "AI-powered accounting certification preparation for CPA, CMA, ACCA and more.",
};

// Marketing site uses the same 6-theme system as the dashboard (via MarketingShell + the shared
// ThemeToggle in Navbar). The dark-family themes (dark/midnight) additionally get the "Neural
// Noir" glass/dot-grid/Playfair treatment; light/ocean/forest/sunset render with their own colors.
export default function MarketingLayout({ children }: MarketingLayoutProps) {
  return (
    <MarketingShell className={playfair.variable}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </MarketingShell>
  );
}
