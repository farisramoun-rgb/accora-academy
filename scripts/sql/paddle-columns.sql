-- Paddle billing columns (replaces Stripe for customer checkout/webhooks).
-- Idempotent: safe to re-run. Mirrored in prisma/schema.prisma.
-- Stripe columns remain for historical rows; new subscriptions are provisioned via Paddle.

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "paddleCustomerId" TEXT;
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "paddleSubscriptionId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_paddleSubscriptionId_key" ON "Subscription" ("paddleSubscriptionId");

ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "paddlePriceId" TEXT;

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "paddleTransactionId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_paddleTransactionId_key" ON "Payment" ("paddleTransactionId");
