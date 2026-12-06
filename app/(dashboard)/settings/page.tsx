"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SecurityPanel } from "@/components/settings/security-panel";
import { usePreferences, type FontSize, type Density } from "@/hooks/use-preferences";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import {
  Palette,
  CreditCard,
  LifeBuoy,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  ShieldCheck,
  ChevronRight,
  Mail,
  Type,
  Rows3,
  RefreshCw,
  CalendarDays,
} from "lucide-react";

interface SubscriptionInfo {
  plan: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

const PLAN_TONE: Record<string, string> = {
  FREE: "bg-muted text-muted-foreground",
  STARTER: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  PRO: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  ELITE: "bg-amber-500/15 text-amber-600 dark:text-amber-500",
  UNLIMITED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

export default function SettingsPage() {
  const { sidebarCollapsed, setSidebarCollapsed, fontSize, setFontSize, density, setDensity } = usePreferences();
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);

  useEffect(() => {
    fetch("/api/subscription")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setSubscription(data))
      .catch(() => undefined);
  }, []);

  const plan = subscription?.plan ?? "STARTER";
  const status = subscription?.status ?? "ACTIVE";

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your account, appearance, and security." />

      <Tabs defaultValue="account" className="space-y-6">
        <TabsList>
          <TabsTrigger value="account">
            <User className="mr-1.5 h-3.5 w-3.5" />
            Account
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette className="mr-1.5 h-3.5 w-3.5" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
            Security
          </TabsTrigger>
        </TabsList>

        {/* ============================== ACCOUNT ============================== */}
        <TabsContent value="account" className="space-y-6">
          {/* Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>The identity you use across the academy.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar className="h-14 w-14">
                  <AvatarImage src={user?.image ?? undefined} alt="" />
                  <AvatarFallback className="text-lg">
                    {(user?.name ?? user?.email ?? "?").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg font-semibold leading-tight">{user?.name ?? "Student"}</p>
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
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    {user?.email ?? "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Subscription */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="h-4 w-4 text-primary" />
                Subscription
              </CardTitle>
              <CardDescription>Your plan, renewal date, and billing options.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground">Current plan</p>
                  <p className="mt-1 font-semibold">{plan}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarDays className="h-3 w-3" />
                    {subscription?.cancelAtPeriodEnd ? "Access ends" : "Renews on"}
                  </p>
                  <p className="mt-1 font-semibold">
                    {subscription?.currentPeriodEnd
                      ? new Date(subscription.currentPeriodEnd).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <RefreshCw className="h-3 w-3" />
                    Auto-renewal
                  </p>
                  <p className="mt-1 font-semibold">{subscription?.cancelAtPeriodEnd ? "Canceled" : "On"}</p>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/settings/billing">
                  Manage Billing
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Help */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <LifeBuoy className="h-4 w-4 text-primary" />
                Help &amp; Support
              </CardTitle>
              <CardDescription>Stuck on something? We answer within one business day.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" asChild>
                <Link href="/settings/support">
                  Contact Support
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================== APPEARANCE ============================== */}
        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Theme</CardTitle>
              <CardDescription>Choose from 6 themes: Light, Dark, Ocean, Forest, Sunset, or Midnight.</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeToggle />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Layout &amp; Reading</CardTitle>
              <CardDescription>Applies instantly and is remembered on this device.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  ) : (
                    <PanelLeftClose className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  )}
                  <div>
                    <p className="font-medium">Sidebar</p>
                    <p className="text-sm text-muted-foreground">Collapse to icons-only on desktop</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
                  {sidebarCollapsed ? "Expand" : "Collapse"}
                </Button>
              </div>

              <Separator />

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Type className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Font size</p>
                    <p className="text-sm text-muted-foreground">Scales text across the whole app</p>
                  </div>
                </div>
                <Select value={fontSize} onValueChange={(v) => setFontSize((v ?? "base") as FontSize)}>
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sm">Small</SelectItem>
                    <SelectItem value="base">Default</SelectItem>
                    <SelectItem value="lg">Large</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Rows3 className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Density</p>
                    <p className="text-sm text-muted-foreground">Tightens spacing on cards and page padding</p>
                  </div>
                </div>
                <Select value={density} onValueChange={(v) => setDensity((v ?? "comfortable") as Density)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="comfortable">Comfortable</SelectItem>
                    <SelectItem value="compact">Compact</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================== SECURITY ============================== */}
        <TabsContent value="security" className="space-y-6">
          <SecurityPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
