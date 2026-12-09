import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Accora Academy",
  description: "The terms that govern your use of Accora Academy.",
};

interface Section {
  title: string;
  paragraphs: string[];
  list?: string[];
}

const SECTIONS: Section[] = [
  {
    title: "1. Acceptance of Terms",
    paragraphs: [
      "By creating an account or using Accora Academy (the “Service”), you agree to these Terms of Service and to our Privacy Policy. If you do not agree, please do not use the Service.",
    ],
  },
  {
    title: "2. Accounts",
    paragraphs: [
      "You must provide accurate information when registering and keep your credentials secure. Accounts are personal — sharing your login with others or allowing more than one person to study under a single subscription is not permitted. We may suspend accounts that violate these terms.",
      "You can enable two-factor authentication in Settings → Security, and we strongly recommend it.",
    ],
  },
  {
    title: "3. Subscriptions & Billing",
    paragraphs: [
      "Paid plans are billed through Paddle on a recurring basis (monthly or yearly, as chosen at checkout) and renew automatically until canceled. Paid plans start with a 7-day free trial where offered at checkout: no charge is taken during the trial, and you can cancel before it ends to avoid the first charge. Where a plan change is prorated, Paddle's proration rules apply.",
      "You may cancel at any time from Settings → Billing using the Cancel subscription button. Cancellation takes effect at the end of the current billing period, and you keep full access until then. Charges are refundable under our Refund & Cancellation Policy — in particular, a charge may be refunded if you contact us within 14 days of that charge. Discount codes, where offered, apply as shown at checkout.",
      "Prices may change with reasonable notice; your price for the current billing period will not change mid-cycle.",
    ],
  },
  {
    title: "4. Acceptable Use",
    paragraphs: [
      "You agree not to:",
    ],
    list: [
      "Redistribute, scrape, resell, or systematically copy study content, practice questions, or AI-generated material from the Service;",
      "Use the AI tutor or practice features to build a competing product or dataset;",
      "Interfere with the Service's operation, probe its security, or access other users' data;",
      "Upload unlawful, infringing, or malicious content anywhere the Service accepts input.",
    ],
  },
  {
    title: "5. Study Content & Intellectual Property",
    paragraphs: [
      "The curriculum, practice questions, explanations, and AI-generated study aids are provided for your personal exam preparation only. Accora Academy retains all rights in the content and the Service. Your own notes, flashcards, and progress data belong to you.",
    ],
  },
  {
    title: "6. AI Features",
    paragraphs: [
      "The AI tutor and related features generate responses grounded in the Service's curriculum, and — where you ask questions beyond it — in public web sources. AI output can contain mistakes. Always verify important conclusions against your study material; the Service is a study aid, not professional advice, and it is not affiliated with, endorsed by, or a guarantee of results from AICPA, IMA, ACCA, or any examining body.",
      "Messages you send to the tutor are processed as described in the Privacy Policy.",
    ],
  },
  {
    title: "7. Exam Content Integrity",
    paragraphs: [
      "Some third-party exam bodies impose confidentiality rules on their exam content. You agree not to use the Service to request, reproduce, or distribute content that would violate an exam body's confidentiality or professional-ethics rules.",
    ],
  },
  {
    title: "8. Disclaimer & Liability",
    paragraphs: [
      "The Service is provided “as is” without warranties of any kind. We work hard to keep the curriculum accurate and current, but we do not guarantee uninterrupted availability, that content is error-free, or that use of the Service will produce any exam outcome.",
      "To the maximum extent permitted by law, Accora Academy is not liable for indirect or consequential damages, and our total liability for any claim is limited to the amount you paid us in the twelve months before the claim arose.",
    ],
  },
  {
    title: "9. Termination",
    paragraphs: [
      "You may deactivate your account at any time (Settings → Security). We may suspend or terminate accounts that break these terms or create risk for other users or the Service.",
    ],
  },
  {
    title: "10. Changes",
    paragraphs: [
      "We may update these terms as the Service evolves. Material changes will be announced in the Service; continuing to use it after a change takes effect means you accept the updated terms.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Terms of Service</h1>
      <p className="mt-4 text-sm text-muted-foreground">Last updated: December 2026</p>

      <div className="mt-12 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
            {section.paragraphs.map((paragraph, i) => (
              <p key={i} className="mt-3 leading-relaxed text-muted-foreground">
                {paragraph}
              </p>
            ))}
            {section.list && (
              <ul className="mt-3 space-y-2">
                {section.list.map((item, i) => (
                  <li key={i} className="flex gap-2 leading-relaxed text-muted-foreground">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <p className="mt-14 text-sm text-muted-foreground">
        Questions about these terms?{" "}
        <Link href="/contact" className="font-medium text-primary hover:underline">
          Contact us
        </Link>{" "}
        — see also our{" "}
        <Link href="/privacy" className="font-medium text-primary hover:underline">
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/refund-policy" className="font-medium text-primary hover:underline">
          Refund &amp; Cancellation Policy
        </Link>
        .
      </p>
    </div>
  );
}
