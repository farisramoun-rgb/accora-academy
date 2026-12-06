import arcjet, { detectBot, slidingWindow } from "@arcjet/next";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const aj = arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [
    detectBot({
      mode: "LIVE",
      allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:MONITOR"],
    }),
    slidingWindow({
      mode: "LIVE",
      interval: 60,
      max: 60,
    }),
  ],
});

const authRoutes = ["/login", "/register", "/forgot-password"];
const protectedRoutes = [
  "/home",
  "/study",
  "/ai",
  "/exams",
  "/progress",
  "/account",
  "/settings",
  "/notifications",
];
const adminRoutes = ["/admin"];
const adminOnlyRoutes = ["/admin/users", "/admin/curriculum", "/admin/analytics", "/admin/monetization", "/admin/compliance", "/admin/moderation"];
const supportRoutes = ["/support"];

// Paths that must stay reachable even from a read-only impersonation session — ending the
// impersonation itself, and NextAuth's own sign-out/session machinery, so an agent can never get
// stuck unable to regain control of their own session.
const READ_ONLY_EXEMPT_API_PREFIXES = ["/api/auth", "/api/admin/stop-impersonating"];

// Wrapping each role check in a function call (rather than repeating `token?.role !== "X"`
// inline across sequential if-statements) sidesteps TypeScript narrowing the role's type based
// on an earlier, unrelated route check's early return — the checks below are independent (each
// gated by its own route-prefix flag), not a single exhaustive chain over the same condition.
function hasRole(role: string | undefined, ...allowed: string[]): boolean {
  return !!role && allowed.includes(role);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api")) {
    // API auth/authorization is enforced per-route (see lib/auth.ts's requireXSession
    // helpers) — this block does exactly one thing centrally: a SUPPORT agent's read-only
    // "view as user" impersonation (lib/impersonation.ts) must never be able to perform a
    // state-changing request through ANY API route, not just the new /api/support/** ones,
    // because the minted token carries the target student's real role and is indistinguishable
    // from an ordinary student session to every pre-existing route. Runs before Arcjet
    // intentionally and skips it entirely for API paths — Arcjet's bot detection isn't tuned for
    // server-to-server traffic like the Stripe webhook (which carries no session cookie, so
    // getToken() below just resolves to null for it and this check no-ops harmlessly).
    if (READ_ONLY_EXEMPT_API_PREFIXES.some((p) => pathname.startsWith(p))) {
      return NextResponse.next();
    }
    const apiToken = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (apiToken?.impersonationReadOnly === true && request.method !== "GET" && request.method !== "HEAD") {
      return NextResponse.json(
        { error: "This is a read-only support session — actions are disabled while viewing as this user." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  const decision = await aj.protect(request);

  if (decision.isDenied()) {
    if (decision.reason.isEmail()) {
      return NextResponse.json(
        { error: "Email address is invalid or disposable" },
        { status: 403 }
      );
    }
    if (decision.reason.isBot()) {
      return NextResponse.json({ error: "Bot detected" }, { status: 403 });
    }
    if (decision.reason.isRateLimit()) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );
  const isAdminRoute = adminRoutes.some((route) => pathname.startsWith(route));
  const isAdminOnlyRoute = adminOnlyRoutes.some((route) => pathname.startsWith(route));
  const isSupportRoute = supportRoutes.some((route) => pathname.startsWith(route));

  if ((isProtectedRoute || isAdminRoute || isSupportRoute) && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminOnlyRoute && !hasRole(token?.role, "ADMIN")) {
    return NextResponse.redirect(new URL("/admin/topics", request.url));
  }

  if (isAdminRoute && !hasRole(token?.role, "ADMIN", "EDITOR")) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  if (isSupportRoute && !hasRole(token?.role, "ADMIN", "SUPPORT")) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  if (isAuthRoute && token) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|icons|logos|public|sw\\.js).*)",
    "/api/:path*",
  ],
};
