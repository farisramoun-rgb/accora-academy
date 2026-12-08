"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";

/**
 * Client-side session gate for the dashboard. Page middleware no longer runs on dashboard
 * routes (that cost Worker CPU on every page load and the pages are static shells anyway),
 * so this is what sends signed-out visitors to /login. All dashboard *data* is fetched from
 * API routes that verify the session server-side, so nothing is exposed in the meantime.
 *
 * It also acts on a revoked session: a JWT can't be invalidated server-side mid-flight, so a
 * "revoke this session" action elsewhere marks the LoginEvent revoked and the session callback
 * surfaces `error: "SessionRevoked"` — this watcher is what actually signs the client out.
 */
export function SessionGuard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?callbackUrl=${encodeURIComponent(pathname || "/home")}`);
    }
  }, [status, router, pathname]);

  useEffect(() => {
    if (session?.error === "SessionRevoked") {
      signOut({ callbackUrl: "/login" });
    }
  }, [session]);

  return null;
}
