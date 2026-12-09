import { NextRequest, NextResponse } from "next/server";
import { handlePaddleWebhookEvent, type PaddleWebhookEvent } from "@/services/payment.service";
import { isAllowedPaddleWebhookIp } from "@/lib/paddle-webhook-ips";
import { logger } from "@/lib/logger";

/** Paddle sends `Paddle-Signature: ts=<unix>;<h1=<hex>}` where h1 is HMAC-SHA256 of
 *  `${ts}:${rawBody}` keyed with the webhook secret. Verify before parsing — the exact raw
 *  body bytes matter, so read text() first and never re-serialize. */
async function verifyPaddleSignature(rawBody: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(";").map((part) => {
      const idx = part.indexOf("=");
      return [part.slice(0, idx), part.slice(idx + 1)];
    })
  );
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${ts}:${rawBody}`));
  const expected = [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");

  if (expected.length !== h1.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ h1.toLowerCase().charCodeAt(i);
  }
  return mismatch === 0;
}

export async function POST(request: NextRequest) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) {
    logger.error("Paddle webhook received but PADDLE_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  // Source-IP allowlist (defence in depth ahead of the signature check): Paddle's current
  // sending IPs are fetched from their /ips endpoints, never hard-coded — see
  // lib/paddle-webhook-ips.ts. On Cloudflare the original client IP arrives as
  // CF-Connecting-IP; absent that header (local dev / non-CF invocation) the check is skipped
  // and the signature below still gates the request.
  const sourceIp = request.headers.get("cf-connecting-ip");
  if (sourceIp) {
    if (!(await isAllowedPaddleWebhookIp(sourceIp))) {
      logger.warn("Paddle webhook rejected: source IP not in Paddle allowlist", { sourceIp });
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    logger.warn("Paddle webhook without cf-connecting-ip; relying on signature check only");
  }

  const rawBody = await request.text();
  const valid = await verifyPaddleSignature(rawBody, request.headers.get("paddle-signature"), secret);
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PaddleWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaddleWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    await handlePaddleWebhookEvent(event);
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
