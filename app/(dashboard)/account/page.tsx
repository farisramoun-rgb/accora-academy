"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loading } from "@/components/shared/loading";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { getAccountOverview, updateAccount } from "@/actions/account";
import { PasswordSection } from "@/components/settings/security-panel";
import { TwoFactorPanel } from "@/components/settings/two-factor-panel";
import { LoginHistoryPanel } from "@/components/settings/login-history-panel";
import { cn } from "@/lib/utils";
import {
  GraduationCap,
  Layers,
  StickyNote,
  CalendarDays,
  KeyRound,
  CreditCard,
  Check,
} from "lucide-react";

interface SubscriptionData {
  plan?: string;
  status?: string;
  currentPeriodEnd?: string | Date | null;
  cancelAtPeriodEnd?: boolean;
}

interface AccountData {
  name?: string | null;
  email?: string | null;
  createdAt?: string | Date;
  hasPassword?: boolean;
  twoFactorEnabled?: boolean;
  accounts?: { provider: string }[];
  profile?: { bio?: string | null; preferredLang?: string | null } | null;
  subscriptions?: SubscriptionData[];
  _count?: { studyProgress?: number; exams?: number; flashcards?: number; notes?: number };
}

const PLAN_TONE: Record<string, string> = {
  FREE: "bg-muted text-muted-foreground",
  STARTER: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  PRO: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  ELITE: "bg-amber-500/15 text-amber-600 dark:text-amber-500",
  UNLIMITED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export default function AccountPage() {
  const { user, update } = useAuth();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [preferredLang, setPreferredLang] = useState("en");
  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Fire immediately rather than waiting for useAuth's session fetch: the server action
    // authenticates itself, so serialising the two only adds a round trip to first paint.
    getAccountOverview().then((acc) => {
      if (cancelled) return;
      const data = (acc.data as AccountData | null) ?? null;
      setName(data?.name ?? "");
      setBio(data?.profile?.bio ?? "");
      setPreferredLang(data?.profile?.preferredLang ?? "en");
      setAccount(data);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = bio !== (account?.profile?.bio ?? "") || preferredLang !== (account?.profile?.preferredLang ?? "en") || name !== (account?.name ?? "");

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await updateAccount({ name, bio, preferredLang });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      await update({ name });
      setAccount((prev) => ({
        ...prev,
        name,
        profile: { bio, preferredLang },
      }));
      toast.success("Your profile has been updated.");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  const subscription = account?.subscriptions?.[0] ?? null;
  const plan = subscription?.plan ?? "FREE";
  const status = subscription?.status ?? "ACTIVE";
  const providers = account?.accounts?.map((a) => a.provider) ?? [];
  const hasPassword = !!account?.hasPassword;
  const hasGoogle = providers.includes("google");
  const studyTopics = account?._count?.studyProgress ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Account" description="Your profile, plan, and sign-in details." />

      {/* Profile header */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 p-6">
          <UserAvatar name={user?.name} image={user?.image} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold leading-tight">{user?.name ?? "Student"}</h2>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", PLAN_TONE[plan] ?? PLAN_TONE.STARTER)}>
                {plan} plan
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  status === "ACTIVE"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-500",
                )}
              >
                {status.toLowerCase()}
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{user?.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                Member since {formatDate(account?.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1">
                <KeyRound className="h-3 w-3" />
                {hasPassword ? "Password sign-in" : ""}
                {hasPassword && hasGoogle ? " + " : ""}
                {hasGoogle ? "Google" : ""}
                {!hasPassword && !hasGoogle ? "— " + "no linked sign-in method" : ""}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href="/settings/billing">
                <CreditCard className="mr-2 h-4 w-4" />
                Manage Billing
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Study snapshot */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Activity</CardTitle>
              <CardDescription>Everything you've created so far.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <SnapshotRow icon={GraduationCap} label="Study topics" value={studyTopics} />
              <SnapshotRow icon={Check} label="Practice exams" value={account?._count?.exams ?? 0} />
              <SnapshotRow icon={Layers} label="Flashcards" value={account?._count?.flashcards ?? 0} />
              <SnapshotRow icon={StickyNote} label="Notes" value={account?._count?.notes ?? 0} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Subscription</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Plan</span>
                <span className="font-medium">{plan}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {subscription?.cancelAtPeriodEnd ? "Access ends" : "Renews on"}
                </span>
                <span className="font-medium">{formatDate(subscription?.currentPeriodEnd ?? null)}</span>
              </div>
              <Separator />
              <Button variant="outline" size="sm" className="w-full" asChild>
                <a href="/settings/billing">View plans &amp; billing</a>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Profile form */}
        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>How you appear to yourself across the academy. Changes apply immediately.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={user?.email || ""} readOnly className="text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                Contact support to change the email on your account.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                placeholder="Tell us about yourself..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="preferredLang">Content language</Label>
              <Select value={preferredLang} onValueChange={(v) => setPreferredLang(v ?? "en")}>
                <SelectTrigger id="preferredLang" className="w-full sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="ar">Arabic (where available)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Sets which language lessons open in by default, for topics that have an Arabic
                translation and plans with Arabic access.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button onClick={handleSave} disabled={saving || !dirty}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              {dirty && !saving && <p className="text-xs text-muted-foreground">You have unsaved changes.</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      {account && (
        <>
          <PasswordSection hasPassword={hasPassword} />
          <TwoFactorPanel hasPassword={hasPassword} enabled={!!account.twoFactorEnabled} />
        </>
      )}
      {/* Not gated on the overview: it fetches independently, so it loads in parallel. */}
      <LoginHistoryPanel />
    </div>
  );
}

function SnapshotRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="h-4 w-4" />
        {label}
      </span>
      <span className="text-sm font-semibold">{value}</span>
    </div>
  );
}
