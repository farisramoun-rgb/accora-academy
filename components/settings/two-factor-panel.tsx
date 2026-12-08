"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getUserAccount } from "@/actions/account";
import { enrollTwoFactor, confirmTwoFactor, disableTwoFactorAction } from "@/actions/security";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loading } from "@/components/shared/loading";
import { ShieldCheck, ShieldOff } from "lucide-react";

type Status = "loading" | "no-password" | "disabled" | "enrolling" | "backup-codes" | "enabled" | "disabling";

export function TwoFactorPanel({
  hasPassword: hasPasswordProp,
  enabled: enabledProp,
}: {
  hasPassword?: boolean;
  enabled?: boolean;
} = {}) {
  const preloaded = hasPasswordProp !== undefined && enabledProp !== undefined;
  const [status, setStatus] = useState<Status>(
    preloaded ? (hasPasswordProp ? (enabledProp ? "enabled" : "disabled") : "no-password") : "loading"
  );
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [disablePassword, setDisablePassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preloaded) return;
    getUserAccount().then((result) => {
      if (!result.data?.password) {
        setStatus("no-password");
      } else {
        setStatus(result.data.twoFactorEnabled ? "enabled" : "disabled");
      }
    });
  }, [preloaded]);

  async function handleStartEnroll() {
    setBusy(true);
    try {
      const result = await enrollTwoFactor();
      if (result.error || !result.data) {
        toast.error(result.error ?? "Failed to start enrollment");
        return;
      }
      setQrCodeDataUrl(result.data.qrCodeDataUrl);
      setSecret(result.data.secret);
      setStatus("enrolling");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    setBusy(true);
    try {
      const result = await confirmTwoFactor(code);
      if (result.error || !result.data) {
        toast.error(result.error ?? "Invalid code");
        return;
      }
      setBackupCodes(result.data.backupCodes);
      setCode("");
      setStatus("backup-codes");
    } finally {
      setBusy(false);
    }
  }

  function handleFinishEnrollment() {
    setBackupCodes([]);
    setStatus("enabled");
    toast.success("Two-factor authentication is now enabled.");
  }

  async function handleDisable() {
    setBusy(true);
    try {
      const result = await disableTwoFactorAction(disablePassword);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setDisablePassword("");
      setStatus("disabled");
      toast.success("Two-factor authentication has been disabled.");
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") return <Loading size="sm" className="min-h-[10vh]" />;

  if (status === "no-password") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Two-factor authentication
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Two-factor authentication is only available for accounts with a password. Your
            account signs in with Google.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (status === "backup-codes") {
    return (
      <Card className="border-primary/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Save your backup codes
          </CardTitle>
          <CardDescription>
            Each code can be used once to sign in if you lose access to your authenticator app.
            Save these somewhere safe — they won&apos;t be shown again.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-4 font-mono text-sm">
            {backupCodes.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <Button onClick={handleFinishEnrollment}>I&apos;ve saved my backup codes</Button>
        </CardContent>
      </Card>
    );
  }

  if (status === "enrolling") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Set up two-factor authentication
          </CardTitle>
          <CardDescription>
            Scan this QR code with an authenticator app (Google Authenticator, Authy, 1Password),
            then enter the 6-digit code it shows.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {qrCodeDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- a locally-generated data: URL, not a remote image
            <img src={qrCodeDataUrl} alt="Two-factor authentication QR code" className="h-40 w-40 rounded-lg border bg-white p-2" />
          )}
          {secret && (
            <p className="text-xs text-muted-foreground">
              Can&apos;t scan? Enter this key manually: <span className="font-mono">{secret}</span>
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="totp-code">6-digit code</Label>
            <Input id="totp-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
          </div>
          <div className="flex gap-2">
            <Button onClick={handleConfirm} disabled={busy || code.length === 0}>
              Confirm
            </Button>
            <Button variant="outline" onClick={() => setStatus("disabled")} disabled={busy}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" />
          Two-factor authentication
          {status === "enabled" && <Badge variant="secondary">Enabled</Badge>}
        </CardTitle>
        <CardDescription>
          Adds a second step to sign-in using an authenticator app.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === "enabled" || status === "disabling" ? (
          <>
            <Label htmlFor="disable-password">Enter your password to disable two-factor authentication</Label>
            <Input
              id="disable-password"
              type="password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
            />
            <Button variant="destructive" onClick={handleDisable} disabled={busy || !disablePassword}>
              <ShieldOff className="mr-2 h-4 w-4" />
              Disable two-factor authentication
            </Button>
          </>
        ) : (
          <Button onClick={handleStartEnroll} disabled={busy}>
            Enable two-factor authentication
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
