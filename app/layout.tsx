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
const SITE_TITLE = "Accora Academy | Master Accounting Certifications";
const SITE_DESCRIPTION =
  "AI-powered platform for CPA, CMA, ACCA and more. Practice smarter with personalized study plans and instant explanations.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: "Accora Academy",
    images: ["/logo.png"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/logo.png"],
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
