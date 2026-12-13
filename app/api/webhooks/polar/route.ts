import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { verifyPolarSignature, type PolarWebhookEvent } from "@/lib/polar";
import { handlePolarWebhookEvent } from "@/services/payment.service";

/**
 * Polar webhook receiver (Standard Webhooks). The raw body and the webhook-id /
 * webhook-timestamp / webhook-signature headers are verified before any processing;
 * provisioning is idempotent, so redeliveries converge instead of duplicating rows.
 * Subscription state is the source of truth — the browser return from hosted checkout
 * never mutates the plan by itself.
 */
export async function POST(request: NextRequest) {
  const payload = await request.text();
  const webhookId = request.headers.get("webhook-id") ?? "";
  const timestamp = request.headers.get("webhook-timestamp") ?? "";
  const signature = request.headers.get("webhook-signature") ?? "";
  const secret = process.env.POLAR_WEBHOOK_SECRET ?? "";

  if (!secret) {
    logger.error("Polar webhook received but POLAR_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const valid = await verifyPolarSignature({
    payload,
    webhookId,
    timestamp,
    signatureHeader: signature,
    secret,
  });
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PolarWebhookEvent;
  try {
    event = JSON.parse(payload) as PolarWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    await handlePolarWebhookEvent(event);
  } catch (error) {
    // 500 so Polar redelivers; provisioning steps are idempotent by design.
    logger.error("Polar webhook processing failed", error as Error, { eventType: event.type });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
