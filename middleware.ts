import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Workers-free-tier CPU policy
 * ---------------------------
 * Every middleware invocation costs CPU on the Workers request budget, and the free plan
 * allows only 10 ms per request. Arcjet (bot detection + sliding-window rate limiting) was
 * the single largest consumer here: it performs a network round-trip plus crypto on every
 * matched request, which alone exceeded the 10 ms budget on /login and /register even though
 * those pages are fully static. It has been removed from the request path.
 *
 * Page-level authorization now lives where it is actually needed:
 *   - dashboard pages are static shells whose data all comes from API routes that call
 *     `auth()` themselves, and the dashboard layout redirects unauthenticated visitors
 *     client-side (components/shared/session-guard.tsx);
 *   - /admin and /support layouts verify the session server-side and redirect.
 *
 * That leaves exactly one thing that must be centralized: a SUPPORT agent's read-only
 * "view as user" impersonation. The minted token carries the target student's real role and
 * is indistinguishable from an ordinary session to every pre-existing route, so this guard
 * rejects any state-changing API request made with a read-only impersonation token.
 *
 * Routes are matched only for /api/** — marketing, auth and dashboard pages never invoke
 * this middleware, so Cloudflare serves them as static assets with no Worker CPU at all.
 */

// Paths that must stay reachable even from a read-only impersonation session — ending the
// impersonation itself, and NextAuth's own sign-out/session machinery, so an agent can never
// get stuck unable to regain control of their own session.
const READ_ONLY_EXEMPT_API_PREFIXES = ["/api/auth", "/api/admin/stop-impersonating"];

/** Skip JWT verification entirely when no session cookie is present (webhooks, cron,
 *  unauthenticated calls) — getToken would just resolve to null. */
function hasSessionCookie(request: NextRequest): boolean {
  for (const cookie of request.cookies.getAll()) {
    if (
      cookie.name.startsWith("next-auth.session-token") ||
      cookie.name.startsWith("__Secure-next-auth.session-token")
    ) {
      return true;
    }
  }
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The guard below only ever rejects state-changing requests, so read-only API traffic (the
  // overwhelming majority: dashboard, study, notifications, ...) skips JWT verification entirely.
  if (request.method === "GET" || request.method === "HEAD") {
    return NextResponse.next();
  }

  if (READ_ONLY_EXEMPT_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = hasSessionCookie(request)
    ? await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
    : null;

  if (token?.impersonationReadOnly === true) {
    return NextResponse.json(
      { error: "This is a read-only support session — actions are disabled while viewing as this user." },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  // API only. Static marketing/auth/dashboard pages are served straight from the assets
  // binding without invoking the Worker, which is what keeps them inside the free CPU budget.
  matcher: ["/api/:path*"],
};
