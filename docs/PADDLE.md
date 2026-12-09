# Paddle setup guide

Customer payments run on **Paddle** (merchant of record — handles VAT/sales tax, cards, and
payouts). Stripe remains only for legacy admin tools and is no longer used at checkout.

## Sandbox vs Live (start in Sandbox)

- **Sandbox** is Paddle's practice environment: separate test account, sandbox API keys
  (they start with `pdl_sdbx_`) and fake test cards. No real money moves. Always build and test
  here first.
- **Live** is real money. Same code, different keys — go live by swapping the env vars and
  re-running the catalog script with a live key (it creates separate live products/prices).

## One-time setup

1. In the Paddle dashboard, switch to **Sandbox** (top of the page).
2. **Developers → API keys**: create a secret API key. Put it in `.env.local` as
   `PADDLE_API_KEY` (never commit it; never paste it in chat).
3. Create a **client-side token** (Paddle → My account → Settings → Authentication →
   Client-side tokens, or `POST /client-tokens`). Put it in `.env.local` as
   `PADDLE_CLIENT_TOKEN`. It's public by design, so it can go in a plain Worker variable.
4. **Developers → Notifications**: create a webhook endpoint with URL
   `https://accoraacademy.com/api/webhooks/paddle`, copy its signing secret into
   `.env.local` as `PADDLE_WEBHOOK_SECRET`. The destination must be subscribed to at least
   `subscription.created`, `subscription.updated`, `transaction.completed`, and
   `transaction.payment_failed` — provisioning upgrades the plan from `subscription.*`, and
   renewals/cancellations arrive on `subscription.updated`. (Defensively, the
   `transaction.completed` handler also fetches and syncs the subscription from the Paddle API
   if no row exists yet, so a filtered/lost `subscription.created` still provisions; a missing
   `subscription.updated` would still leave end-of-period downgrades undelivered.)
5. Create the catalog (products + monthly/yearly prices, 7-day trials, GB/IE/AU price
   overrides), reusing anything already created:

   ```
   node scripts/setup-paddle-catalog.mjs --dry-run   # preview payloads first
   node scripts/setup-paddle-catalog.mjs             # sandbox here (test_ key); live later
   ```

6. Copy the printed `PADDLE_PRICE_*` lines into `.env.local`, plus:
   - **Worker secrets/variables** (runtime): Cloudflare dashboard → Workers → `accora-academy`
     → Settings → Variables and Secrets — add `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`,
     `PADDLE_CLIENT_TOKEN`, and all `PADDLE_PRICE_*`. (GitHub secrets do **not** reach the
     deployed Worker.)
   - The client token is read at request time by `/api/paddle/config`, so a plain variable is
     enough and changing it needs no redeploy. For sandbox, if it's unset the app falls back to
     a built-in sandbox token; live **requires** a live `PADDLE_CLIENT_TOKEN`.
7. Redeploy (push to `main` or run the workflow manually).

## Testing in Sandbox

- Use test card `4242 4242 4242 4242`, any future expiry, any CVC.
- Subscribing at `/settings/billing` should open the Paddle overlay, start a **7-day trial**
  (no charge), and the webhook provisions the plan within seconds. Check
  **Developers → Notifications/logs** in Paddle if the plan doesn't update.
- Cancel from `/settings/billing` → access continues until the period end, then drops to Free.

**Required account setting:** before the first transaction, set a default payment link in the
dashboard (Sandbox → Settings → Checkout, or your account's checkout settings) — otherwise
Paddle rejects transaction creation with
`transaction_default_checkout_url_not_set`.

## Going live

The code is already environment-driven — there are **no sandbox IDs hard-coded in the app**
(price IDs come from `PADDLE_PRICE_*` env vars, the API base from the shape of
`PADDLE_API_KEY`, and the sandbox client-token fallback is never returned for a live key).
Cutover is therefore an env/secret swap, not a code change:

1. **Domain approval (no API — dashboard only).** In the **Live** account go to
   My account → Settings → Website approval and submit `accoraacademy.com` and
   `www.accoraacademy.com`. Live checkout will not load on an unapproved domain. Both
   currently resolve and serve the real site (verified).
2. **Live API key.** Live account → Developers → API keys → create a secret key (needs
   products/prices read+create for the catalog script). Put it in a local-only file
   `.env.live.local` as `PADDLE_API_KEY=...` (`.env*` is git-ignored) — never paste it in
   chat or commit it. The catalog script then runs against live:
   `node --env-file=.env.live.local scripts/setup-paddle-catalog.mjs`
   It reuses/creates the same catalog as sandbox and **prints the live
   `PADDLE_PRICE_*` mapping** (prices are not secret). Sandbox equivalents being replaced:

   | Env var | Sandbox price (old) | Live price (new) |
   | --- | --- | --- |
   | `PADDLE_PRICE_STARTER` | `pri_01m9c07dhten6z8bj3p7km1rhm` | `pri_01m9e3sztrh90kgpaxh345vv59` |
   | `PADDLE_PRICE_STARTER_YEARLY` | `pri_01m9c07e328rcb3xy71g8yzk2w` | `pri_01m9e3t0y7qjbdbc9qj4rk0hse` |
   | `PADDLE_PRICE_PRO` | `pri_01m9c07ez0yw50g0r7dfv4e41q` | `pri_01m9e3t28h83dtb4zzr981jdzn` |
   | `PADDLE_PRICE_PRO_YEARLY` | `pri_01m9c07fbm4s3swgkcx8aw0b14` | `pri_01m9e3t2vsj7bmhhmv3nyxv9c9` |
   | `PADDLE_PRICE_ELITE` | `pri_01m9c07g7mf011h6kqsfk65y0h` | `pri_01m9e3t441705bafe8szpvn0j3` |
   | `PADDLE_PRICE_ELITE_YEARLY` | `pri_01m9c07gkzcqmw4q0y7tnhrtqd` | `pri_01m9e3t59apq83rp4c4sb6ptmn` |
   | `PADDLE_PRICE_UNLIMITED` | `pri_01m9c07hdrzna369572z9r4gm8` | `pri_01m9e3t77tzh4g4aq58ekej39a` |
   | `PADDLE_PRICE_UNLIMITED_YEARLY` | `pri_01m9c07hvdf6b5d9n9syq05303` | `pri_01m9e3t8e7vz2fvmdp3xe1k9g6` |

   There are no Paddle discounts to migrate (none exist in sandbox; app discount codes live
   in our database). Products: Accora Starter/Pro/Elite/Unlimited, monthly + yearly (10×),
   7-day trials, GB/IE/AU overrides — identical payloads, new live IDs.
3. **Live client token.** Create one (`live_...`) under My account → Settings →
   Authentication → Client-side tokens. It is public by design. Set it as the Worker
   variable `PADDLE_CLIENT_TOKEN`. (Created via the API on 2026-12-09; value staged in the
   local `.env.live.local`, never committed.) (Paddle.js needs the sandbox environment explicitly
   only for `test_` tokens — `lib/paddle-checkout.ts` sets it conditionally, so a `live_`
   token never touches sandbox; the server likewise picks `api.paddle.com` from a live key.
   The conditionals are deliberate: removing them would break sandbox testing before cutover.)
4. **Live webhook destination.** Live → Developers → Notifications → create destination
   `https://accoraacademy.com/api/webhooks/paddle` subscribed to `subscription.created`,
   `subscription.updated`, `transaction.completed`, `transaction.payment_failed`. Copy its
   signing secret to the Worker secret `PADDLE_WEBHOOK_SECRET`. (No REST list/create endpoint
   responded in sandbox — dashboard-managed.)
5. **Default payment link.** Once the domain is approved, set it to
   `https://accoraacademy.com/pricing` — via `PATCH /settings/checkout-url`
   (`{"default_url": "..."}`; needs `checkout_settings.write`) or, if that returns
   `forbidden`, under Checkout → Checkout settings in the dashboard. (Sandbox already
   points there. Against live: first attempt on 2026-12-09 was rejected with
   `checkout_url_domain_not_approved` (approval pending); after the owner approved the
   domain the same day, the PATCH succeeded and a follow-up GET confirmed
   `https://accoraacademy.com/pricing`.)
6. **Worker secrets.** Cloudflare dashboard → Workers → `accora-academy` → Settings →
   Variables and Secrets: replace `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`,
   `PADDLE_CLIENT_TOKEN` (variable) and all eight `PADDLE_PRICE_*` with the live values.
   That swap **is** the cutover — do it only after steps 1–5, then test a real (smallest)
   checkout immediately and watch provisioning. Rollback = restore the sandbox values.
   (Status 2026-12-09: swap applied — production serves the live client token and the
   cross-environment customer recreation was verified live. First live transaction creation
   was rejected by Paddle with "Checkouts aren't enabled for this account" until the live
   account onboarding is fully completed in the dashboard; retry checkout creation after.)
7. **Webhook IP allowlist (done in code).** `lib/paddle-webhook-ips.ts` fetches Paddle's
   current sending CIDRs from `api.paddle.com/ips` and `sandbox-api.paddle.com/ips`
   (`data.ipv4_cidrs`, /32s today), caches the resolved list for 1 h per isolate, and the
   webhook route rejects non-Paddle `CF-Connecting-IP` sources with 403 ahead of the HMAC
   signature check. Nothing is hard-coded; if both lists fail to load it fails open so real
   events are never dropped by an /ips outage (the signature still gates).

### Go-live audit (Part 2, Dec 2026)

- **Terms** (`/terms`, 200) and **Privacy** (`/privacy`, 200): live and specific — but both
  still said payments run on Stripe. **Fixed**: now Paddle (merchant of record), cancel via
  Settings → Billing; both bumped to December 2026.
- **Refund/Cancellation Policy**: did not exist (`/refund*` all 404). **Added** `/refund-policy`
  (+ footer link) with a **14-day refund window** (full refund of a charge requested within
  14 days of that charge, via Paddle; duplicate/error charges refunded regardless) alongside
  the existing cancel-at-period-end behaviour — wording set by the owner, Dec 2026.
- **Product description**: homepage title/hero ("AI-powered CPA, CMA & ACCA exam prep") — clear.
- **Contact**: `/contact` linked from the homepage header/footer (one click) — OK.
- **Pricing**: `/pricing` shows $0/$39/$79/$129/$199 matching `lib/plan-config.ts` and the
  catalog script; live prices are created with identical amounts by construction — verify the
  script's printed mapping against the page at cutover. Yearly billing (10× monthly, save 17%)
  is offered on both `/pricing` and `/settings/billing`; DB yearly prices were aligned to the
  Paddle yearly charges ($390/$790/$1,290/$1,990) in Dec 2026 so displayed price = charged price.
- **Domains**: `accoraacademy.com` and `www` both serve the real site (200). Approval status
  itself is only visible in the Paddle dashboard (step 1 above).
- **Residual sandbox gaps worth testing before cutover**: cancel-at-period-end → drop to Free,
  plan switch, and failed-payment (past_due) paths have not been exercised end-to-end live;
  the trial provisioning path has (sandbox Starter trial verified in DB + billing page).

## Prices

USD monthly mirrors `lib/plan-config.ts`: Starter $39, Pro $79, Elite $129, Unlimited $199;
yearly = 10× monthly. Overrides: Starter £29/€35/A$55, Pro £59/€69/A$109, Elite £99/€109/A$179,
Unlimited £149/€179/A$279 (yearly ×10). Adjust in `scripts/setup-paddle-catalog.mjs` and re-run;
existing price IDs are reused when amounts/trials match.
