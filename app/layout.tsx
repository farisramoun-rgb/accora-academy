import type { Metadata } from "next";
import { Geist_Mono, Inter, Manrope, Outfit, Lexend, Nunito, Lora } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";
import { AuthProvider } from "@/providers/auth-provider";
import { PostHogProvider } from "@/components/posthog-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";

// Light is the default. Each of the other 5 themes swaps `--font-sans` to its own family below
// (see the per-theme `--font-sans` overrides in globals.css). Only Inter — the family the default
// theme renders — is preloaded; the rest ship their CSS but load on first use. Preloading all of
// them made every first visit download ten woff2 files for fonts the visitor would never see.
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-dark", preload: false });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-ocean", preload: false });
const lexend = Lexend({ subsets: ["latin"], variable: "--font-forest", preload: false });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-sunset", preload: false });
const lora = Lora({ subsets: ["latin"], variable: "--font-midnight", preload: false });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";
const SITE_TITLE = "Accora Academy | CPA & CMA Exam Prep";
const SITE_DESCRIPTION =
  "AI-powered platform for CPA and CMA exam preparation. Personalized study plans, AI tutor, simulators, and mock exams to help you pass your accounting certification.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "CPA exam prep",
    "CMA exam prep",
    "accounting certification",
    "CPA study guide",
    "CMA study guide",
    "Certified Public Accountant",
    "Certified Management Accountant",
    "accounting exam simulator",
    "CPA mock exam",
    "CMA mock exam",
  ],
  authors: [{ name: "Accora Team", url: `${SITE_URL}/about` }],
  publisher: "Accora Academy",
  category: "Education",
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: "Accora Academy",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: "Accora Academy logo",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/logo.png"],
    creator: "@accoraacademy",
  },
  other: {
    "application-name": "Accora Academy",
    "apple-mobile-web-app-title": "Accora Academy",
    "theme-color": "#ffffff",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "h-full",
        "antialiased",
        geistMono.variable,
        "font-sans",
        inter.variable,
        manrope.variable,
        outfit.variable,
        lexend.variable,
        nunito.variable,
        lora.variable
      )}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AuthProvider>
            <PostHogProvider>{children}</PostHogProvider>
          </AuthProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
