/**
 * Creates the Polar catalog (one recurring product per plan x interval; the product carries
 * {plan, interval} metadata) and the production webhook endpoint. Idempotent: existing
 * products/endpoints are reused. Price IDs and the webhook secret are written to .env.local
 * (POLAR_PRICE_* / POLAR_WEBHOOK_SECRET) — never printed.
 *
 * Trials are applied at checkout time (trial_interval=day x7 on yearly), not on the price.
 *
 *   node scripts/setup-polar-catalog.mjs
 */
import fs from "node:fs";

const envPath = ".env.local";
const envText = fs.readFileSync(envPath, "utf8");
const get = (n) => (envText.match(new RegExp(`^${n}=(.*)$`, "m"))?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
const token = get("POLAR_ACCESS_TOKEN");
if (!token) throw new Error("POLAR_ACCESS_TOKEN missing in .env.local");
const base = get("POLAR_ENV") === "sandbox" ? "https://sandbox-api.polar.sh/v1" : "https://api.polar.sh/v1";
const WEBHOOK_URL = process.env.POLAR_WEBHOOK_URL || "https://accoraacademy.com/api/webhooks/polar";

const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" };

async function api(method, path, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const detail = json?.detail ? JSON.stringify(json.detail).slice(0, 400) : text.slice(0, 400);
    throw new Error(`${method} ${path} failed (${res.status}): ${detail}`);
  }
  return json;
}

function upsertEnv(key, value) {
  const current = fs.readFileSync(envPath, "utf8");
  const line = `${key}=${value}`;
  const next = new RegExp(`^${key}=.*$`, "m").test(current)
    ? current.replace(new RegExp(`^${key}=.*$`, "m"), line)
    : current.endsWith("\n") ? current + line + "\n" : current + "\n" + line + "\n";
  fs.writeFileSync(envPath, next);
}

const PLANS = [
  { key: "STARTER", name: "Accora Starter", monthly: 3900, yearly: 39000 },
  { key: "PRO", name: "Accora Pro", monthly: 7900, yearly: 79000 },
  { key: "ELITE", name: "Accora Elite", monthly: 12900, yearly: 129000 },
  { key: "UNLIMITED", name: "Accora Unlimited", monthly: 19900, yearly: 199000 },
];

const existing = await api("GET", "/products/?limit=100");
const byName = new Map((existing?.items ?? []).map((p) => [p.name, p]));

for (const plan of PLANS) {
  for (const interval of ["monthly", "yearly"]) {
    const name = `${plan.name} — ${interval === "monthly" ? "Monthly" : "Yearly"}`;
    const amount = interval === "monthly" ? plan.monthly : plan.yearly;
    let product = byName.get(name);
    if (!product) {
      product = await api("POST", "/products/", {
        name,
        recurring_interval: interval === "monthly" ? "month" : "year",
        recurring_interval_count: 1,
        metadata: { plan: plan.key, interval },
        prices: [{ amount_type: "fixed", price_amount: amount, price_currency: "usd" }],
      });
      console.log(`${name}: created`);
    } else {
      console.log(`${name}: exists, reusing`);
    }
    const price = (product.prices ?? [])[0];
    if (!price?.id) throw new Error(`${name}: no price on product`);
    upsertEnv(`POLAR_PRICE_${plan.key}${interval === "yearly" ? "_YEARLY" : ""}`, price.id);
    console.log(`  price=${price.id}`);
  }
}

// Webhook endpoint (production URL). Secret is returned once — write it straight to env.
const endpoints = await api("GET", "/webhooks/endpoints/?limit=100").catch(() => null);
const existingEndpoint = (endpoints?.items ?? []).find((e) => e.url === WEBHOOK_URL);
if (existingEndpoint) {
  console.log(`webhook endpoint exists (${existingEndpoint.id}); secret unchanged`);
} else {
  const endpoint = await api("POST", "/webhooks/endpoints/", {
    url: WEBHOOK_URL,
    format: "raw",
    events: [
      "subscription.created",
      "subscription.updated",
      "subscription.active",
      "subscription.canceled",
      "subscription.revoked",
      "subscription.past_due",
      "order.created",
      "checkout.created",
    ],
  });
  if (!endpoint.secret) throw new Error("webhook endpoint created but no secret returned");
  upsertEnv("POLAR_WEBHOOK_SECRET", endpoint.secret);
  console.log(`webhook endpoint created (${endpoint.id}); secret written to .env.local`);
}

console.log("done. price ids + webhook secret are in .env.local");
