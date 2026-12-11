#!/usr/bin/env node
/**
 * Smoke-test the Experiential Labs Free plan without exposing the key.
 *
 *   node scripts/check-experiential-labs.mjs
 *
 * Reads EXPERIENTIAL_LABS_API_KEY (or .env.local) and:
 *   1. lists the models the key can see;
 *   2. calls a *free* chat model with a tiny prompt;
 *   3. prints model/usage so you can compare against the plan limits.
 *
 * Never prints the key. Never calls a paid model.
 */

import { existsSync, readFileSync } from "node:fs";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  }
  return out;
}

const env = loadEnvFile(".env.local");
const key = process.env.EXPERIENTIAL_LABS_API_KEY || env.EXPERIENTIAL_LABS_API_KEY;
const base = (
  process.env.EXPERIENTIAL_LABS_BASE_URL ||
  env.EXPERIENTIAL_LABS_BASE_URL ||
  "https://api.experientiallabs.ai/v1"
).replace(/\/+$/, "");
const model = process.env.AI_MODEL || "deepseek-v4.1-flash";
const FREE_MODELS = ["deepseek-v4.1-flash", "gpt-6-luna"];

if (!key) {
  console.error("Missing EXPERIENTIAL_LABS_API_KEY (environment or .env.local).");
  process.exit(1);
}
if (!FREE_MODELS.includes(model)) {
  console.error(`Refusing to run: "${model}" is not on the Free-plan chat allowlist.`);
  process.exit(1);
}

async function request(path, init) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

const models = await request("/models", { method: "GET" });
if (!models.response.ok) {
  console.error(`Model list failed: HTTP ${models.response.status}`);
  console.error(JSON.stringify(models.body, null, 2).slice(0, 1_000));
  process.exit(1);
}
console.log("Models visible to this key:");
for (const entry of models.body?.data ?? []) {
  console.log(`  - ${entry.id}${FREE_MODELS.includes(entry.id) ? " (free chat)" : ""}`);
}

const completion = await request("/chat/completions", {
  method: "POST",
  headers: { "Idempotency-Key": crypto.randomUUID() },
  body: JSON.stringify({
    model,
    max_tokens: 32,
    temperature: 0,
    messages: [
      {
        role: "user",
        content: "Reply with exactly: Accora tutor check OK",
      },
    ],
  }),
});

if (!completion.response.ok) {
  console.error(`Chat failed: HTTP ${completion.response.status}`);
  if (completion.response.status === 402) {
    console.error(
      "The account is not verified for chat. Experiential Labs requires a payment method on file " +
        "(a temporary $1 hold that is released, not charged) before chat completions work, even on " +
        "free models. Add it in the provider dashboard; this app never adds billing details or " +
        "upgrades the plan.",
    );
  }
  console.error(JSON.stringify(completion.body, null, 2).slice(0, 1_000));
  process.exit(1);
}

const choice = completion.body?.choices?.[0];
console.log("");
console.log(`Model: ${completion.body?.model ?? model}`);
console.log(`Reply: ${choice?.message?.content ?? "(empty)"}`);
console.log(`Usage: ${JSON.stringify(completion.body?.usage ?? {})}`);
console.log(
  "Free plan: 10 requests/min, 250K tokens/min, 1M tokens/day shared, reset 00:00 UTC.",
);
