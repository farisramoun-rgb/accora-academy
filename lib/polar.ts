/**
 * Polar (merchant of record) client + webhook signature verification.
 *
 * Replaces Paddle entirely. Server-side only: the organization access token
 * (`POLAR_ACCESS_TOKEN`) never reaches the browser. Checkout is a hosted redirect flow;
 * subscription state arrives via signed webhooks (Standard Webhooks scheme).
 *
 * Base URLs: production https://api.polar.sh/v1, sandbox https://sandbox-api.polar.sh/v1
 * (selected with POLAR_ENV=sandbox).
 */

export function polarBaseUrl(): string {
  return process.env.POLAR_ENV === "sandbox"
    ? "https://sandbox-api.polar.sh/v1"
    : "https://api.polar.sh/v1";
}

export async function polarFetch<T>(path: string, init: RequestInit): Promise<T> {
  const token = process.env.POLAR_ACCESS_TOKEN;
  if (!token) throw new Error("Polar isn't configured yet (missing POLAR_ACCESS_TOKEN)");

  const res = await fetch(`${polarBaseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const body = (await res.json().catch(() => null)) as { detail?: unknown; message?: string } | null;
  if (!res.ok) {
    const detail =
      typeof body?.detail === "string" ? body.detail : JSON.stringify(body?.detail ?? body?.message ?? "unknown error");
    throw new Error(`Polar API ${init.method ?? "GET"} ${path} failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  return body as T;
}

// ---------- Standard Webhooks signature verification ----------

const WEBHOOK_TOLERANCE_SECONDS = 300;

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Verifies a Polar webhook delivery. Headers follow the Standard Webhooks scheme:
 * `webhook-id`, `webhook-timestamp`, `webhook-signature` (space-separated `v1,<base64>`
 * entries; any matching entry passes, to tolerate secret rotation). The secret is the
 * `whsec_`-prefixed base64 key returned when the endpoint was created.
 */
export async function verifyPolarSignature(params: {
  payload: string;
  webhookId: string;
  timestamp: string;
  signatureHeader: string;
  secret: string;
}): Promise<boolean> {
  const { payload, webhookId, timestamp, signatureHeader, secret } = params;
  if (!webhookId || !timestamp || !signatureHeader || !secret) return false;

  const tsSeconds = Number(timestamp);
  if (!Number.isFinite(tsSeconds)) return false;
  if (Math.abs(Date.now() / 1000 - tsSeconds) > WEBHOOK_TOLERANCE_SECONDS) return false;

  let keyBytes: Uint8Array;
  try {
    keyBytes = base64ToBytes(secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret);
  } catch {
    return false;
  }

  const signedContent = `${webhookId}.${timestamp}.${payload}`;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(signedContent)),
  );
  const expectedBase64 = bytesToBase64(signature);

  for (const entry of signatureHeader.split(" ").filter(Boolean)) {
    const comma = entry.indexOf(",");
    if (comma < 0) continue;
    const version = entry.slice(0, comma);
    const value = entry.slice(comma + 1);
    if (version !== "v1" || !value) continue;
    if (value === expectedBase64) return true;
    try {
      if (timingSafeEqual(base64ToBytes(value), signature)) return true;
    } catch {
      // Malformed candidate signature; keep checking the remaining entries.
    }
  }
  return false;
}

// ---------- Webhook payload shapes (defensive: read known fields, ignore the rest) ----------

export interface PolarSubscriptionData {
  id?: string;
  status?: string;
  customer_id?: string;
  customer_external_id?: string | null;
  customer?: { id?: string; external_id?: string | null } | null;
  prices?: Array<{ id?: string }> | null;
  price_id?: string | null;
  current_period_start?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean | null;
  canceled_at?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface PolarOrderData {
  id?: string;
  paid?: boolean;
  status?: string;
  total_amount?: number;
  currency?: string;
  customer_id?: string;
  customer_external_id?: string | null;
  customer?: { id?: string; external_id?: string | null } | null;
  subscription_id?: string | null;
  checkout_id?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface PolarWebhookEvent {
  type: string;
  data: PolarSubscriptionData | PolarOrderData;
}

export type PolarSubscriptionStatus = "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED" | "INCOMPLETE";

export function mapPolarStatus(status: string | undefined): PolarSubscriptionStatus {
  switch (status) {
    case "trialing":
      return "TRIALING";
    case "active":
      return "ACTIVE";
    case "past_due":
    case "unpaid":
      return "PAST_DUE";
    case "canceled":
      return "CANCELED";
    default:
      return "INCOMPLETE";
  }
}

/** The price that defines the plan/interval for a subscription payload. */
export function polarSubscriptionPriceId(data: PolarSubscriptionData): string | undefined {
  return data.price_id ?? data.prices?.find((p) => p?.id)?.id ?? undefined;
}
