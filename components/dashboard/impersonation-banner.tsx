"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { UserCog } from "lucide-react";

export function ImpersonationBanner() {
  const { session } = useAuth();
  const [stopping, setStopping] = useState(false);

  if (!session?.impersonatedBy) return null;

  async function handleStop() {
    setStopping(true);
    const res = await fetch("/api/admin/stop-impersonating", { method: "POST" });
    const data = await res.json();
    window.location.href = data.redirectTo ?? "/admin/users";
  }

  return (
    <div className="flex items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950">
      <span className="flex items-center gap-2">
        <UserCog className="h-4 w-4" />
        {session.impersonationReadOnly ? "Viewing (read-only) as " : "Viewing as "}
        {session.user?.name ?? session.user?.email} — impersonated by {session.impersonatedBy.name}
        {session.impersonationReadOnly && " — actions are disabled"}
      </span>
      <Button size="sm" variant="outline" className="border-amber-950/30 bg-amber-500/50" onClick={handleStop} disabled={stopping}>
        {stopping ? "Stopping..." : "Stop Impersonating"}
      </Button>
    </div>
  );
}
