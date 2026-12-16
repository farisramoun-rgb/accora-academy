import { PostHog } from "posthog-node";

/**
 * Server-side PostHog capture for authoritative lifecycle events (sign-up, exam
 * submission, mock start, subscription/payment) that client autocapture cannot
 * reliably attribute. Uses the same project token + stable user ID distinct ID as
 * the browser SDK (see components/posthog-provider.tsx), so client and server
 * events land on the same person. Event names follow PostHog's recommended
 * "[object] [verb]" format (e.g. "user signed up", "exam submitted").
 *
 * No-ops when NEXT_PUBLIC_POSTHOG_KEY is unset, and never throws: analytics must
 * never break auth, exam submission, or webhook provisioning. Per-request client
 * with flushAt 1 / flushInterval 0 + shutdown, per the Next.js server guide.
 */
export async function captureServerEvent(
  distinctId: string | null | undefined,
  event: string,
  properties?: Record<string, unknown>,
): Promise<void> {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || !distinctId) return;
  const client = new PostHog(key, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    flushAt: 1,
    flushInterval: 0,
  });
  try {
    client.capture({ distinctId, event, properties });
  } catch (error) {
    console.warn(`[posthog-server] capture failed (${event}):`, error);
  } finally {
    await client.shutdown().catch(() => undefined);
  }
}
