import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Accora Academy",
  description: "How Accora Academy collects, uses, and protects your data.",
};

interface Section {
  title: string;
  paragraphs: string[];
  list?: string[];
}

const SECTIONS: Section[] = [
  {
    title: "1. What We Collect",
    paragraphs: ["We collect only what the Service needs to work:"],
    list: [
      "Account data — your name, email address, and password (stored only as a salted hash, never in plain text);",
      "Profile data — your bio, content-language preference, and study goals, if you set them;",
      "Study activity — topics opened, progress and scores, practice-question attempts, exam attempts, streaks, and time spent;",
      "AI conversations — the messages you send to the AI tutor and its responses, stored in your Accora account so your chats can resume and be reviewed for abuse;",
      "Security events — sign-in events (time, provider, IP address, browser user-agent) and administrative audit logs;",
      "Payment data — handled by Paddle, our merchant of record. We never receive or store your full card number; Paddle shares only your subscription status, billing-period dates, and refund status with us.",
    ],
  },
  {
    title: "2. How We Use It",
    paragraphs: ["We use this data to:"],
    list: [
      "Operate the Service — sign you in, track your progress, and serve your plan's content and entitlements;",
      "Personalize your experience — study plans, AI-insights, exam-readiness signals, and your chosen language;",
      "Keep the Service secure — detect abuse, honor two-factor authentication, and maintain audit trails;",
      "Communicate with you — support tickets, essential account notices, and (only if you ask) product updates;",
      "Improve the Service — aggregated, de-identified usage statistics such as feature adoption and content performance.",
    ],
  },
  {
    title: "3. AI Processing",
    paragraphs: [
      "Messages you send to the AI tutor are sent to our AI model provider, Experiential Labs, to generate responses. Curriculum content relevant to your question is included so the tutor answers are grounded in your actual study material. Our application sends only the text needed to answer: your question, recent conversation turns, and course excerpts. It does not attach your name, email address, password, payment details, or account identifiers to the request.",
      "The tutor runs on Experiential Labs' Free plan. On that plan, the provider stores request and response content by default and may use de-identified content under its Data Licensing Program; zero-data-retention and capture-off controls are not available on the Free tier. Do not enter passwords, payment details, government identifiers, or other sensitive personal information into the tutor. We do not log full conversations in our application logs, and we retain your transcript in your Accora account so you can resume or delete it.",
      "We do not use your chat content to train our own models, and we do not sell your personal data. Student data is not intentionally submitted to the provider for anyone known to be under 18.",
    ],
  },
  {
    title: "4. Service Providers We Share With",
    paragraphs: ["Your data is shared only with the processors needed to run the Service:"],
    list: [
      "Paddle — subscription payments and checkout (merchant of record);",
      "AI model providers — Experiential Labs processes tutor requests (chat text and related course excerpts only);",
      "Email delivery — transactional email such as account and security notices;",
      "File storage — uploads where the feature is available.",
      "We may also disclose data where required by law or to protect the rights and safety of users and the Service.",
    ],
  },
  {
    title: "5. Cookies & Sessions",
    paragraphs: [
      "We use only the session cookie and related local storage needed to keep you signed in and remember your interface preferences (theme, font size, density, sidebar state). We do not run third-party advertising or cross-site tracking cookies.",
    ],
  },
  {
    title: "6. Data Retention",
    paragraphs: [
      "Study data is kept while your account is active so your progress, streaks, and notes survive between sessions. Sign-in and audit records are retained for security review. When you deactivate your account, your personal data is removed or anonymized within a reasonable operational window, except records we must keep for legal or fraud-prevention purposes.",
    ],
  },
  {
    title: "7. Your Rights",
    paragraphs: [
      "You can access and correct your profile at any time in Account settings, export what you have created (notes, flashcards, progress) by contacting support, and deactivate your account yourself in Settings → Security. For anything else — including a full copy of your data or a deletion request — contact us and we will respond within a reasonable timeframe.",
      "If you are in the EEA or UK, you additionally have the right to object to processing, request restriction, and lodge a complaint with your supervisory authority.",
    ],
  },
  {
    title: "8. Children",
    paragraphs: [
      "The Service is intended for exam candidates and is not directed at children. We do not knowingly create accounts for anyone under 16; if you believe a child's account exists, contact us and we will remove it. If you are under 18, do not use the AI tutor with personal or sensitive information, and use it only with the consent of a parent or guardian.",
    ],
  },
  {
    title: "9. Security",
    paragraphs: [
      "Passwords are hashed, sessions can be revoked, two-factor authentication is supported, and sensitive administrative actions are audit-logged. No system is perfectly secure, but we design the Service so a breach of one component does not expose what it does not hold — most importantly, we never hold card numbers.",
    ],
  },
  {
    title: "10. Changes & Contact",
    paragraphs: [
      "We will post any changes to this policy on this page with an updated date. Material changes affecting how we use your data will be announced in the Service.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Privacy Policy</h1>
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
        Questions about privacy?{" "}
        <Link href="/contact" className="font-medium text-primary hover:underline">
          Contact us
        </Link>{" "}
        — see also our{" "}
        <Link href="/terms" className="font-medium text-primary hover:underline">
          Terms of Service
        </Link>
        .
      </p>
    </div>
  );
}
