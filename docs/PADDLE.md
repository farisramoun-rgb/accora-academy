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

Repeat steps 2–7 in the **Live** environment (live API key, live client token, live webhook
endpoint + secret, live price IDs from a second catalog-script run), then swap the Worker
secrets to the live values. Sandbox and live catalogs are completely separate.

## Prices

USD monthly mirrors `lib/plan-config.ts`: Starter $39, Pro $79, Elite $129, Unlimited $199;
yearly = 10× monthly. Overrides: Starter £29/€35/A$55, Pro £59/€69/A$109, Elite £99/€109/A$179,
Unlimited £149/€179/A$279 (yearly ×10). Adjust in `scripts/setup-paddle-catalog.mjs` and re-run;
existing price IDs are reused when amounts/trials match.
