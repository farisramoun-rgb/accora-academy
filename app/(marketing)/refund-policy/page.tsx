import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | Accora Academy",
  description: "How cancellations and refunds work for Accora Academy subscriptions.",
};

interface Section {
  title: string;
  paragraphs: string[];
  list?: string[];
}

const SECTIONS: Section[] = [
  {
    title: "1. Cancelling Your Subscription",
    paragraphs: [
      "You may cancel a paid subscription at any time from Settings → Billing using the Cancel subscription button. Cancellation takes effect at the end of the current billing period: you keep full access to your plan until that date, and no further renewal charges are made. Switching to the Free plan follows the same rule — your paid access continues until the end of the period you have already paid for.",
      "There is nothing to cancel on the Free plan. Deleting your account (Settings → Security) also ends any paid access associated with that account.",
    ],
  },
  {
    title: "2. Free Trials",
    paragraphs: [
      "Paid plans may begin with a free trial (7 days where offered at checkout). No payment is taken during the trial. If you cancel before the trial ends, you will not be charged and access continues until the end of the trial. If you do not cancel, the subscription converts to a paid plan and the first charge is taken by Paddle at the end of the trial.",
    ],
  },
  {
    title: "3. Refunds",
    paragraphs: [
      "Payments are processed by Paddle, our merchant of record. Because cancelled subscriptions keep full access until the end of the period already paid for, subscription fees for a billing period that has already started are generally not refundable.",
      "Exceptions where we will refund through Paddle:",
    ],
    list: [
      "A duplicate or incorrect charge (for example, being charged after a cancellation that took effect before the charge);",
      "A charge made in error, including a first charge after a trial that you cancelled before it ended;",
      "Cases where a refund is required by applicable law.",
    ],
  },
  {
    title: "4. How to Request a Refund",
    paragraphs: [
      "Contact us via the Contact page with the email address on your account and the transaction details (date and amount). Approved refunds are issued by Paddle to your original payment method; how quickly they appear depends on your payment provider. If a charge is refunded or reversed in full, your plan returns to Free.",
    ],
  },
  {
    title: "5. Plan Changes",
    paragraphs: [
      "Upgrades take effect immediately through Paddle checkout. Downgrades and cancellations take effect at the end of the current billing period, as described above, so you always receive the access you have paid for.",
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Refund &amp; Cancellation Policy</h1>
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
        Questions about billing or refunds?{" "}
        <Link href="/contact" className="font-medium text-primary hover:underline">
          Contact us
        </Link>{" "}
        — see also our{" "}
        <Link href="/terms" className="font-medium text-primary hover:underline">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-medium text-primary hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
