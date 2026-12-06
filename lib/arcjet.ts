import arcjet, { detectBot, protectSignup, slidingWindow, shield } from "@arcjet/next";

const aj = arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [
    shield({ mode: "LIVE" }),
    detectBot({
      mode: "LIVE",
      allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:MONITOR"],
    }),
    slidingWindow({
      mode: "LIVE",
      interval: 60,
      max: 60,
    }),
  ],
});

export const arcjetShield = aj;

export const arcjetSignup = arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [
    protectSignup({
      email: {
        mode: "LIVE",
        deny: ["DISPOSABLE", "INVALID", "NO_MX_RECORDS"],
      },
      bots: {
        mode: "LIVE",
        allow: [],
      },
      rateLimit: {
        mode: "LIVE",
        interval: "10m",
        max: 5,
      },
    }),
    slidingWindow({
      mode: "LIVE",
      interval: 60,
      max: 10,
    }),
  ],
});

export const arcjetAI = arcjet({
  key: process.env.ARCJET_KEY!,
  characteristics: ["userId"],
  rules: [
    slidingWindow({
      mode: "LIVE",
      interval: 60,
      max: 30,
    }),
  ],
});

export const arcjetExam = arcjet({
  key: process.env.ARCJET_KEY!,
  characteristics: ["userId"],
  rules: [
    slidingWindow({
      mode: "LIVE",
      interval: 300,
      max: 10,
    }),
  ],
});
