/**
 * Creates (or reuses) the Paddle product catalog for Accora's paid plans.
 *
 * Usage:
 *   node scripts/setup-paddle-catalog.mjs --dry-run   # print payloads, call nothing
 *   node scripts/setup-paddle-catalog.mjs             # create/reuse via the Paddle API
 *
 * Requires PADDLE_API_KEY in the environment (sandbox `test_...` keys hit
 * api.sandbox.paddle.com; live keys hit api.paddle.com — override with PADDLE_API_BASE).
 * Prints the PADDLE_PRICE_* env vars to copy into .env.local and the Worker secrets.
 * Prices mirror lib/plan-config.ts (keep the two in sync).
 */
const DRY_RUN = process.argv.includes("--dry-run");
const API_KEY = process.env.PADDLE_API_KEY ?? "";
const BASE =
  process.env.PADDLE_API_BASE?.replace(/\/$/, "") ||
  (API_KEY.includes("sdbx") || API_KEY.startsWith("test_")
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com");

const PLANS = [
  { key: "STARTER", name: "Starter", monthlyUsd: 39, gbp: 29, eur: 35, aud: 55 },
  { key: "PRO", name: "Pro", monthlyUsd: 79, gbp: 59, eur: 69, aud: 109 },
  { key: "ELITE", name: "Elite", monthlyUsd: 129, gbp: 99, eur: 109, aud: 179 },
  { key: "UNLIMITED", name: "Unlimited", monthlyUsd: 199, gbp: 149, eur: 179, aud: 279 },
];

function pricePayload(plan, yearly) {
  const mult = yearly ? 10 : 1;
  const cents = (usd) => String(Math.round(usd * mult * 100));
  return {
    name: `Accora ${plan.name} (${yearly ? "yearly" : "monthly"})`,
    description: `${plan.name} subscription for Accora Academy — billed ${yearly ? "yearly" : "monthly"}, 7-day free trial`,
    unit_price: { amount: cents(plan.monthlyUsd), currency_code: "USD" },
    billing_cycle: { frequency: 1, interval: yearly ? "year" : "month" },
    trial_period: { frequency: 7, interval: "day" },
    unit_price_overrides: [
      { country_codes: ["GB"], unit_price: { amount: cents(plan.gbp), currency_code: "GBP" } },
      { country_codes: ["IE"], unit_price: { amount: cents(plan.eur), currency_code: "EUR" } },
      { country_codes: ["AU"], unit_price: { amount: cents(plan.aud), currency_code: "AUD" } },
    ],
  };
}

async function paddle(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} -> ${res.status}: ${JSON.stringify(body?.error ?? body)}`);
  }
  return body.data;
}

async function findProductByName(name) {
  const products = await paddle("/products?status=active&per_page=100");
  return products.find((p) => p.name === name) ?? null;
}

async function findPrice(productId, payload) {
  const prices = await paddle(`/prices?product_id=${productId}&status=active&per_page=100`);
  return (
    prices.find(
      (p) =>
        p.billing_cycle?.interval === payload.billing_cycle.interval &&
        p.billing_cycle?.frequency === payload.billing_cycle.frequency &&
        p.unit_price?.currency_code === "USD" &&
        p.unit_price?.amount === payload.unit_price.amount &&
        p.trial_period?.frequency === payload.trial_period.frequency
    ) ?? null
  );
}

async function main() {
  const mapping = [];

  for (const plan of PLANS) {
    const productName = `Accora ${plan.name}`;
    if (DRY_RUN) {
      console.log(`\n[DRY RUN] Product: ${productName}`);
      for (const yearly of [false, true]) {
        console.log(`[DRY RUN] ${yearly ? "Yearly" : "Monthly"} price payload:`, JSON.stringify(pricePayload(plan, yearly), null, 2));
        mapping.push(`PADDLE_PRICE_${plan.key}${yearly ? "_YEARLY" : ""}=pri_xxxxxxxxxxxxxx`);
      }
      continue;
    }

    if (!API_KEY) throw new Error("PADDLE_API_KEY is required (or use --dry-run)");

    let product = await findProductByName(productName);
    if (!product) {
      product = await paddle("/products", {
        method: "POST",
        body: JSON.stringify({
          name: productName,
          description: `${plan.name} subscription for Accora Academy`,
          tax_category: "saas",
        }),
      });
      console.log(`Created product ${productName} (${product.id})`);
    } else {
      console.log(`Reusing product ${productName} (${product.id})`);
    }

    for (const yearly of [false, true]) {
      const payload = { product_id: product.id, ...pricePayload(plan, yearly) };
      const existing = await findPrice(product.id, payload);
      const price = existing ?? (await paddle("/prices", { method: "POST", body: JSON.stringify(payload) }));
      console.log(`${existing ? "Reusing" : "Created"} ${yearly ? "yearly" : "monthly"} price ${price.id} for ${plan.name}`);
      mapping.push(`PADDLE_PRICE_${plan.key}${yearly ? "_YEARLY" : ""}=${price.id}`);
    }
  }

  console.log("\n--- Copy these into .env.local and the Worker secrets ---\n");
  console.log(mapping.join("\n"));
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
