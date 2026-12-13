-- Polar billing columns (replaces Paddle for customer checkout/webhooks).
-- Idempotent: safe to re-run. Mirrored in prisma/schema.prisma.
-- Paddle/Stripe columns remain for historical rows; new subscriptions are provisioned via Polar.

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "polarCustomerId" TEXT;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "polarSubscriptionId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_polarSubscriptionId_key" ON "Subscription" ("polarSubscriptionId");

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "polarPriceId" TEXT;

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "polarOrderId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_polarOrderId_key" ON "Payment" ("polarOrderId");

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "polarCheckoutId" TEXT;
