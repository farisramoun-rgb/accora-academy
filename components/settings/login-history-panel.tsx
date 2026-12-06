"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { getLoginEvents, revokeSession } from "@/actions/security";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loading } from "@/components/shared/loading";
import { History, Smartphone } from "lucide-react";

interface LoginEventRow {
  id: string;
  provider: string;
  userAgent: string | null;
  ipAddress: string | null;
  revokedAt: string | Date | null;
  createdAt: string | Date;
}

const PROVIDER_LABELS: Record<string, string> = { google: "Google", credentials: "Password" };

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  // Lightweight, honest best-effort parse (no UA-parsing library) — good enough to distinguish
  // "which device was this," not meant to be a precise device/browser fingerprint.
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Unknown browser";
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "Unknown OS";
  return `${browser} on ${os}`;
}

export function LoginHistoryPanel() {
  const { data: session } = useSession();
  const [events, setEvents] = useState<LoginEventRow[] | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    getLoginEvents().then((result) => setEvents(result.data ?? []));
  }, []);

  async function handleRevoke(id: string) {
    setRevokingId(id);
    try {
      const result = await revokeSession(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Session revoked.");
      const refreshed = await getLoginEvents();
      setEvents(refreshed.data ?? []);
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4" />
          Login history
        </CardTitle>
        <CardDescription>
          Recent sign-ins to your account. Revoking an active session signs it out.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {events === null ? (
          <Loading size="sm" className="min-h-[10vh]" />
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No login history yet.</p>
        ) : (
          <ul className="space-y-2">
            {events.map((event) => {
              const isThisDevice = session?.sid === event.id;
              const isActive = !event.revokedAt;
              return (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium">{summarizeUserAgent(event.userAgent)}</span>
                        <span className="text-muted-foreground">
                          via {PROVIDER_LABELS[event.provider] ?? event.provider}
                        </span>
                        {isThisDevice && <Badge variant="secondary">This device</Badge>}
                        {!isActive && <Badge variant="outline">Revoked</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(event.createdAt).toLocaleString()}
                        {event.ipAddress ? ` · ${event.ipAddress}` : ""}
                      </p>
                    </div>
                  </div>
                  {isActive && !isThisDevice && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRevoke(event.id)}
                      disabled={revokingId === event.id}
                    >
                      {revokingId === event.id ? "Revoking..." : "Revoke"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
