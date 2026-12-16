import posthog from "posthog-js";

/**
 * Fire-and-forget client event tracking for user-behavior analytics.
 * Safe on the server and before PostHog initializes (no-ops). Event names are
 * snake_case verbs (e.g. "topic_viewed", "exam_submitted", "checkout_started").
 * Never pass secrets or tokens as properties.
 */
export function trackEvent(event: string, properties?: Record<string, unknown>): void {
  if (typeof window === "undefined" || !posthog.__loaded) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // Analytics must never break the product flow.
  }
}
