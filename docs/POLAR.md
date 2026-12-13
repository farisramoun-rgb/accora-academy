# Payments — Polar (merchant of record)

Polar replaces Paddle entirely for customer checkout and subscription provisioning.
(Paddle live onboarding never completed; the Paddle code paths were removed in the
cutover commit — historical `paddle*` columns remain for old rows.)

## How it works

- **Checkout:** `POST /api/checkout` (authenticated) creates a hosted Polar checkout via
  `POST /v1/checkouts/` with `external_customer_id = user.id` and metadata
  `{userId, plan, interval, discountCode}`; the browser redirects to Polar's hosted page.
  Yearly checkouts start a **7-day trial** (`trial_interval=day`, count 7, set at checkout
  creation). On return, the student lands on `/settings/billing?polar=success`.
- **Provisioning:** `POST /api/webhooks/polar` verifies the Standard Webhooks signature
  (`webhook-id` / `webhook-timestamp` / `webhook-signature`, secret `POLAR_WEBHOOK_SECRET`),
  then `services/payment.service.ts` syncs `subscription.*` events into the `Subscription`
  row and records `order.created` as `Payment` rows. Both steps are idempotent
  (unique `polarSubscriptionId` / `polarOrderId`), so redeliveries converge.
- **Status mapping:** trialing→TRIALING (full access), active→ACTIVE, past_due/unpaid→PAST_DUE,
  canceled→CANCELED with plan dropped to FREE, anything else→INCOMPLETE.
- **Cancel:** `PATCH /v1/subscriptions/{id}` with `{cancel_at_period_end: true}` — access
  continues until `currentPeriodEnd`; the `subscription.updated` webhook confirms state.
- **Discounts:** codes are validated against our DB first, then resolved to a Polar discount
  id (codes must exist in Polar too — create them in the Polar dashboard). Redemption is
  counted on paid orders via order metadata.

## Catalog

`scripts/setup-polar-catalog.mjs` creates one recurring Polar product per plan × interval
(`Accora Pro — Monthly/Yearly`, metadata `{plan, interval}`) and the production webhook
endpoint, then writes `POLAR_PRICE_*` ids and `POLAR_WEBHOOK_SECRET` into `.env.local`.
Re-running is safe (existing products/endpoint are reused). Prices mirror `lib/plan-config.ts`
amounts (USD cents): Starter 3900/39000, Pro 7900/79000, Elite 12900/129000,
Unlimited 19900/199000.

## Environment

| Variable | Notes |
| --- | --- |
| `POLAR_ACCESS_TOKEN` | **Required**, server-only secret (Organization Access Token). Never `NEXT_PUBLIC_*`. |
| `POLAR_WEBHOOK_SECRET` | **Required**, server-only secret (`whsec_...` from endpoint creation). |
| `POLAR_ENV` | `sandbox` → `sandbox-api.polar.sh` (needs a sandbox token); unset = production. |
| `POLAR_PRICE_<PLAN>` / `POLAR_PRICE_<PLAN>_YEARLY` | Written by the catalog script; required for checkout. |

## Go-live checklist

1. Polar account onboarding + payout details completed in the Polar dashboard.
2. Worker secrets set: `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`; vars: `POLAR_PRICE_*`.
3. Webhook endpoint exists for `https://accoraacademy.com/api/webhooks/polar` (the catalog
   script creates it) with subscription/order events subscribed.
4. Smoke test with a real checkout in sandbox (`POLAR_ENV=sandbox` + sandbox token), then flip.

## Notes

- Refunds are handled in the Polar dashboard (14-day full-refund policy copy on the site
  is unchanged); `order.refunded` events are not subscribed — refund state is not synced.
- Schema: `polarCustomerId`, `polarSubscriptionId` (unique), `polarPriceId` on
  `Subscription`; `polarOrderId` (unique), `polarCheckoutId` on `Payment`
  (`scripts/sql/polar-columns.sql`, mirrored in `prisma/schema.prisma`).
