"use client";

import { useEffect } from "react";
import { useSession, signOut } from "next-auth/react";

// A JWT session can't be invalidated server-side mid-flight, so a "revoke this session" action
// elsewhere (login history) can only mark the underlying LoginEvent revoked — this watcher is
// what actually acts on that the next time this client checks its session.
export function SessionGuard() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.error === "SessionRevoked") {
      signOut({ callbackUrl: "/login" });
    }
  }, [session]);

  return null;
}
