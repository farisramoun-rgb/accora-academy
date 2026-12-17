// Real plan data (name, price, features) lives in the `PricingPlan` table — see
// `services/monetization.service.ts::listActivePricingPlans`, editable at /admin/monetization.
// No fabricated plan list here (ADR 0001).

export const FAQ_ITEMS = [
  {
    question: "What certifications do you support?",
    answer: "We support CPA and CMA today, with more accounting certifications being added over time. Our content is regularly updated to match the latest exam standards.",
  },
  {
    question: "How does the AI tutor work?",
    answer: "Our AI tutor uses advanced language models trained specifically on accounting concepts. It can explain complex topics, generate practice questions, create flashcards, and provide personalized study recommendations.",
  },
  {
    question: "Can I cancel my subscription anytime?",
    answer: "Yes, you can cancel your subscription at any time. You'll continue to have access until the end of your current billing period.",
  },
  {
    question: "Is there a free trial?",
    answer: "There's no separate trial period — the Starter plan is free with no time limit, so you can try a full section before deciding whether to upgrade.",
  },
  {
    question: "Do you offer refunds?",
    answer: "We offer a 30-day money-back guarantee. If you're not satisfied with our platform, contact support for a full refund.",
  },
  {
    question: "Can I switch between certification tracks?",
    answer: "Absolutely! You can study multiple certification tracks simultaneously or switch between them at any time.",
  },
] as const;
