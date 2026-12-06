import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter, Manrope, Outfit, Lexend, Nunito, Lora } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { AuthProvider } from "@/providers/auth-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";

// Light's default. Each of the other 5 themes swaps `--font-sans` to its own family below
// (see the per-theme `--font-sans` overrides in globals.css) â€” all are loaded up front so
// switching themes changes the font instantly, with no reload or flash of a missing font.
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-dark" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-ocean" });
const lexend = Lexend({ subsets: ["latin"], variable: "--font-forest" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-sunset" });
const lora = Lora({ subsets: ["latin"], variable: "--font-midnight" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
        geistSans.variable,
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
          <AuthProvider>{children}</AuthProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
