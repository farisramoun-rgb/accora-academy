"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import posthog from "posthog-js";

/** Query params that can carry secrets (e.g. password-reset tokens) — never send
 *  their values to analytics. */
const SENSITIVE_PARAMS = ["token", "code", "access_token", "refresh_token", "api_key", "key", "password"];

// Initialize at module load (client only) rather than in an effect: child effects
// run before parent effects in React, so an effect-based init races the initial
// $pageview capture and the first pageview is lost.
if (typeof window !== "undefined") {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  // Per PostHog JS docs: don't send test data while developing.
  const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  if (key && !isLocalHost && !posthog.__loaded) {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      defaults: "2026-08-30",
      capture_pageview: false, // manual capture in PageviewCapture (sanitized URLs)
      person_profiles: "identified_only",
    });
  }
}

export function sanitizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    for (const param of SENSITIVE_PARAMS) parsed.searchParams.delete(param);
    return parsed.toString();
  } catch {
    return url;
  }
}

function PageviewCapture() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname || !posthog.__loaded) return;
    const query = searchParams?.toString();
    posthog.capture("$pageview", {
      $current_url: sanitizeUrl(query ? `${pathname}?${query}` : pathname),
      $pathname: pathname,
    });
  }, [pathname, searchParams]);

  return null;
}

/**
 * PostHog analytics (user-behavior tracking): initializes posthog-js once when
 * NEXT_PUBLIC_POSTHOG_KEY is configured (build-time env — see deploy workflow),
 * captures $pageview on route changes, autocaptures clicks/inputs per PostHog
 * defaults, and identifies the signed-in user (resetting on sign-out). No-ops
 * entirely when no key is set, so local/dev and CI builds are unaffected.
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const identifiedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!posthog.__loaded) return;
    const userId = session?.user?.id;
    if (userId) {
      if (identifiedIdRef.current !== userId) {
        identifiedIdRef.current = userId;
        posthog.identify(userId, {
          email: session.user.email ?? undefined,
          name: session.user.name ?? undefined,
        });
      }
    } else if (identifiedIdRef.current) {
      identifiedIdRef.current = null;
      posthog.reset();
    }
  }, [session?.user?.id, session?.user?.email, session?.user?.name]);

  return (
    <>
      <Suspense fallback={null}>
        <PageviewCapture />
      </Suspense>
      {children}
    </>
  );
}
