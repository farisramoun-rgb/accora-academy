export const PLANS = {
  free: {
    name: "Free",
    stripePriceId: null,
    prices: { monthly: 0, yearly: 0 },
    features: [
      "10 AI messages/month",
      "3 practice exams",
      "25 flashcards",
      "Basic progress tracking",
    ],
    limits: {
      aiMessages: 10,
      exams: 3,
      flashcards: 25,
    },
  },
  pro: {
    name: "Pro",
    stripePriceId: process.env.STRIPE_PRO_PRICE_ID || "price_pro",
    prices: { monthly: 2900, yearly: 29000 },
    features: [
      "Unlimited AI messages",
      "Unlimited exams",
      "Unlimited flashcards",
      "Advanced analytics",
      "Video explanations",
      "Priority support",
    ],
    limits: {
      aiMessages: -1,
      exams: -1,
      flashcards: -1,
    },
  },
  enterprise: {
    name: "Enterprise",
    stripePriceId: process.env.STRIPE_ENTERPRISE_PRICE_ID || "price_enterprise",
    prices: { monthly: 7900, yearly: 79000 },
    features: [
      "Everything in Pro",
      "Team management",
      "Custom content",
      "API access",
      "Dedicated support",
    ],
    limits: {
      aiMessages: -1,
      exams: -1,
      flashcards: -1,
    },
  },
} as const;

export type PlanType = keyof typeof PLANS;
