import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, CreditCard, GraduationCap } from "lucide-react";
import { ContactForm } from "@/components/landing/contact-form";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";

export const metadata: Metadata = {
  title: "Contact | Accora Academy",
  description: "Get in touch with the Accora Academy team about CPA and CMA exam prep, billing, or support.",
  openGraph: {
    title: "Contact | Accora Academy",
    description: "Get in touch with the Accora Academy team about CPA and CMA exam prep, billing, or support.",
    type: "website",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact | Accora Academy",
    description: "Get in touch with the Accora Academy team about CPA and CMA exam prep, billing, or support.",
    images: ["/logo.png"],
  },
};

// Real, verified self-serve paths — not invented shortcuts. Settings > Billing is where both
// the plan/downgrade controls and the certification/section picker actually live.
const SHORTCUTS = [
  {
    icon: CreditCard,
    title: "Change or cancel your plan",
    description: "Settings → Billing lets you downgrade to the Free plan or switch plans anytime.",
    href: "/settings/billing",
  },
  {
    icon: GraduationCap,
    title: "Switch certification or section",
    description: "The same Settings → Billing page lets you change which certification and section you're studying.",
    href: "/settings/billing",
  },
  {
    icon: KeyRound,
    title: "Forgot your password",
    description: "Use \"Forgot password\" on the login page to reset it.",
    href: "/forgot-password",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
      <RevealOnScroll className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">We&apos;re here to help.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          Questions about a certification, billing, or something technical — send us a message
          below and we&apos;ll follow up by email.
        </p>
      </RevealOnScroll>

      <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_360px]">
        <RevealOnScroll>
          <ContactForm />
        </RevealOnScroll>

        <RevealOnScroll delay={0.1}>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Before you reach out
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">A few things you can solve yourself, right now:</p>
            <div className="mt-4 space-y-3">
              {SHORTCUTS.map((s) => (
                <Link
                  key={s.title}
                  href={s.href}
                  className="flex gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="inline-flex h-fit shrink-0 rounded-lg bg-primary/10 p-2">
                    <s.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{s.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{s.description}</p>
                  </div>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-sm">
              <Link href="/pricing" className="text-primary hover:underline">
                View plans &amp; FAQ →
              </Link>
            </p>
          </div>
        </RevealOnScroll>
      </div>
    </div>
  );
}
