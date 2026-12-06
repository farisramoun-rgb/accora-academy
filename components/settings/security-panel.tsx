"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { signOut } from "next-auth/react";
import { getUserAccount, updatePassword, deactivateAccount } from "@/actions/account";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loading } from "@/components/shared/loading";
import { KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { TwoFactorPanel } from "@/components/settings/two-factor-panel";
import { LoginHistoryPanel } from "@/components/settings/login-history-panel";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="currentColor" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="currentColor" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="currentColor" />
    </svg>
  );
}

const PROVIDER_LABELS: Record<string, string> = { google: "Google" };

interface AccountSecurityData {
  hasPassword: boolean;
  providers: string[];
  email: string | null;
}

export function SecurityPanel() {
  const [data, setData] = useState<AccountSecurityData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getUserAccount().then((result) => {
      setData({
        hasPassword: !!result.data?.password,
        providers: result.data?.accounts?.map((a) => a.provider) ?? [],
        email: result.data?.email ?? null,
      });
      setLoading(false);
    });
  }, []);

  if (loading || !data) return <Loading size="md" className="min-h-[20vh]" />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" />
            Connected sign-in methods
          </CardTitle>
          <CardDescription>How you sign in to your account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.providers.map((provider) => (
            <div key={provider} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <GoogleIcon />
              {PROVIDER_LABELS[provider] ?? provider} — connected
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
            <KeyRound className="h-4 w-4" />
            Password — {data.hasPassword ? "set" : "not set"}
          </div>
        </CardContent>
      </Card>

      <PasswordSection hasPassword={data.hasPassword} />

      <TwoFactorPanel />

      <LoginHistoryPanel />

      <DeactivateAccountCard hasPassword={data.hasPassword} email={data.email} />
    </div>
  );
}

/** Self-contained: fetches its own hasPassword state so it can be dropped onto any page
 * (Settings > Security, and the Account page) without that page having to plumb the value
 * through itself. Pass `hasPassword` directly to skip the extra fetch when the caller already
 * has it (as SecurityPanel above does). */
export function PasswordSection({ hasPassword: hasPasswordProp }: { hasPassword?: boolean } = {}) {
  const [hasPassword, setHasPassword] = useState<boolean | null>(hasPasswordProp ?? null);

  useEffect(() => {
    if (hasPasswordProp !== undefined) return;
    getUserAccount().then((result) => setHasPassword(!!result.data?.password));
  }, [hasPasswordProp]);

  if (hasPassword === null) return <Loading size="sm" className="min-h-[10vh]" />;

  if (!hasPassword) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" />
            Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Your account signs in with Google and doesn&apos;t have a password to change.
          </p>
        </CardContent>
      </Card>
    );
  }

  return <ChangePasswordCard />;
}

function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    setSaving(true);
    try {
      const result = await updatePassword({ currentPassword, newPassword, confirmPassword });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Your password has been updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" />
          Change password
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input
            id="currentPassword"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="newPassword">New password</Label>
          <Input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button
          onClick={handleSubmit}
          disabled={saving || !currentPassword || !newPassword || !confirmPassword}
        >
          {saving ? "Updating..." : "Update password"}
        </Button>
      </CardContent>
    </Card>
  );
}

function DeactivateAccountCard({ hasPassword, email }: { hasPassword: boolean; email: string | null }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deactivating, setDeactivating] = useState(false);

  async function handleDeactivate() {
    setDeactivating(true);
    try {
      const result = await deactivateAccount({ password, confirmEmail });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Your account has been deactivated.");
      await signOut({ callbackUrl: "/" });
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setDeactivating(false);
    }
  }

  const canConfirm = hasPassword ? password.length > 0 : confirmEmail.trim().length > 0;

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-destructive">
          <ShieldAlert className="h-4 w-4" />
          Deactivate account
        </CardTitle>
        <CardDescription>
          Deactivating signs you out and blocks sign-in until support reactivates your account.
          This doesn&apos;t cancel an active subscription — do that first from Billing.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <Button variant="destructive" onClick={() => setOpen(true)}>
            Deactivate my account
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deactivate your account?</AlertDialogTitle>
              <AlertDialogDescription>
                You&apos;ll be signed out immediately and won&apos;t be able to sign back in until
                support reactivates the account.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              {hasPassword ? (
                <>
                  <Label htmlFor="deactivate-password">Enter your password to confirm</Label>
                  <Input
                    id="deactivate-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </>
              ) : (
                <>
                  <Label htmlFor="deactivate-email">Type your email ({email}) to confirm</Label>
                  <Input
                    id="deactivate-email"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                  />
                </>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => { setPassword(""); setConfirmEmail(""); }}>
                Cancel
              </AlertDialogCancel>
              <Button variant="destructive" disabled={!canConfirm || deactivating} onClick={handleDeactivate}>
                {deactivating ? "Deactivating..." : "Deactivate account"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
