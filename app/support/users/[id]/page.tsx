"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Loading } from "@/components/shared/loading";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { UserCog, RotateCcw } from "lucide-react";

interface DiagnosticsResponse {
  user: {
    id: string;
    name: string | null;
    email: string | null;
    status: string;
    image: string | null;
    createdAt: string;
    lastActiveAt: string | null;
  };
  diagnostics: {
    plan: { key: string; name: string };
    subscription: { status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null; hasStripeSubscription: boolean } | null;
    entitlement: {
      ticketPriority: string;
      mockExamAccessCount: number | null;
      mockExamRetakes: number | null;
      questionPoolCap: number | null;
      offlineAccess: boolean;
      tts: boolean;
    };
    usage: {
      aiMessages: { used: number; limit: number | null; window: string };
      mockExams: { used: number; limit: number | null };
      offlineAccessGranted: boolean;
    };
    failedPayments: { id: string; amount: number; currency: string; description: string | null; createdAt: string }[];
    recentPayments: { id: string; amount: number; currency: string; status: string; description: string | null; refundedAt: string | null; createdAt: string }[];
    activity: { avgDailyMinutesThisWeek: number; totalSessions: number; mostProductiveDay: string | null };
  };
}

function formatCents(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function SupportUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<DiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [impersonateOpen, setImpersonateOpen] = useState(false);
  const [impersonateReason, setImpersonateReason] = useState("");
  const [impersonating, setImpersonating] = useState(false);

  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [newPlan, setNewPlan] = useState("STARTER");
  const [creditDialogOpen, setCreditDialogOpen] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [trialDialogOpen, setTrialDialogOpen] = useState(false);
  const [trialDays, setTrialDays] = useState("7");
  const [refundReason, setRefundReason] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/support/users/${id}`);
    const json = await res.json();
    if (res.ok) setData(json.data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    Promise.resolve().then(() => load());
  }, [load]);

  async function runAction(body: object, successMessage: string) {
    setBusy(true);
    const res = await fetch(`/api/support/users/${id}/subscription`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      toast.error(json.error || "Action failed");
      return false;
    }
    toast.success(successMessage);
    load();
    return true;
  }

  async function handleImpersonate() {
    if (!impersonateReason.trim()) return;
    setImpersonating(true);
    const res = await fetch(`/api/support/users/${id}/impersonate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: impersonateReason.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    setImpersonating(false);
    if (!res.ok) {
      toast.error(json.error || "Could not start impersonation");
      return;
    }
    window.location.href = json.redirectTo ?? "/home";
  }

  async function handleRefund(paymentId: string) {
    if (!confirm("Refund this payment?")) return;
    setBusy(true);
    const res = await fetch(`/api/support/payments/${paymentId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: refundReason[paymentId] || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      toast.error(json.error || "Refund failed");
      return;
    }
    toast.success(json.data?.executed ? "Refund processed" : "Refund queued for admin approval (over the auto-approve threshold)");
    load();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;
  if (!data) return <p className="text-sm text-muted-foreground">Student not found.</p>;

  const { user, diagnostics } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UserAvatar name={user.name} image={user.image} size="md" />
          <div>
            <h1 className="text-lg font-semibold">{user.name ?? "—"}</h1>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <Button onClick={() => setImpersonateOpen(true)}>
          <UserCog className="h-4 w-4" />
          View as user (read-only)
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Plan &amp; subscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Plan: <span className="font-medium">{diagnostics.plan.name}</span></p>
            <p>Status: <span className="font-medium">{diagnostics.subscription?.status ?? "—"}</span></p>
            {diagnostics.subscription?.cancelAtPeriodEnd && (
              <Badge variant="outline">Cancels at period end</Badge>
            )}
            <p className="text-xs text-muted-foreground">
              {diagnostics.subscription?.hasStripeSubscription ? "Real Stripe subscription" : "No Stripe subscription on file"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Usage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              AI messages: {diagnostics.usage.aiMessages.used}
              {diagnostics.usage.aiMessages.limit !== null ? ` / ${diagnostics.usage.aiMessages.limit}` : " (unlimited)"}
              <span className="text-xs text-muted-foreground"> per {diagnostics.usage.aiMessages.window}</span>
            </p>
            <p>
              Mock exams: {diagnostics.usage.mockExams.used}
              {diagnostics.usage.mockExams.limit !== null ? ` / ${diagnostics.usage.mockExams.limit}` : " (unlimited)"}
            </p>
            <p>Offline access: {diagnostics.usage.offlineAccessGranted ? "Granted by plan" : "Not on this plan"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Avg. this week: {diagnostics.activity.avgDailyMinutesThisWeek} min/day</p>
            <p>Study sessions (90d): {diagnostics.activity.totalSessions}</p>
            <p>Most productive day: {diagnostics.activity.mostProductiveDay ?? "—"}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Subscription operations</CardTitle>
          <CardDescription>Every action here writes to Stripe (when a real subscription exists) and is logged.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setPlanDialogOpen(true)}>Change plan</Button>
          <Button variant="outline" size="sm" onClick={() => setCreditDialogOpen(true)}>Issue credit</Button>
          <Button variant="outline" size="sm" onClick={() => setTrialDialogOpen(true)}>Extend trial</Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => runAction({ action: "CANCEL" }, "Subscription scheduled to cancel at period end")}
          >
            Cancel at period end
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => runAction({ action: "REACTIVATE" }, "Subscription reactivated")}
          >
            Reactivate
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payments</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {diagnostics.recentPayments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No payments recorded.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diagnostics.recentPayments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{formatCents(p.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === "SUCCEEDED" ? "default" : p.status === "REFUNDED" ? "secondary" : "destructive"}>
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{new Date(p.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      {p.status === "SUCCEEDED" && (
                        <div className="flex items-center justify-end gap-2">
                          <Input
                            placeholder="Reason (optional)"
                            className="h-8 w-40"
                            value={refundReason[p.id] ?? ""}
                            onChange={(e) => setRefundReason((r) => ({ ...r, [p.id]: e.target.value }))}
                          />
                          <Button variant="outline" size="sm" disabled={busy} onClick={() => handleRefund(p.id)}>
                            <RotateCcw className="h-4 w-4" />
                            Refund
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={impersonateOpen} onOpenChange={setImpersonateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>View as {user.name ?? user.email}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This opens a read-only session rendering exactly what this student sees. No changes can be made while
            viewing as them. This is logged with your name, the student, and the reason below.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="impersonate-reason">Reason</Label>
            <Textarea
              id="impersonate-reason"
              value={impersonateReason}
              onChange={(e) => setImpersonateReason(e.target.value)}
              placeholder="e.g. Diagnosing 'topic won't load' ticket #123"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImpersonateOpen(false)}>Cancel</Button>
            <Button onClick={handleImpersonate} disabled={!impersonateReason.trim() || impersonating}>
              {impersonating ? "Starting..." : "Start read-only view"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change plan</DialogTitle>
          </DialogHeader>
          <Select value={newPlan} onValueChange={(v) => v && setNewPlan(v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FREE">Free</SelectItem>
              <SelectItem value="STARTER">Starter</SelectItem>
              <SelectItem value="PRO">Pro</SelectItem>
              <SelectItem value="ELITE">Elite</SelectItem>
              <SelectItem value="UNLIMITED">Unlimited</SelectItem>
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={async () => {
                const ok = await runAction({ action: "CHANGE_PLAN", plan: newPlan }, "Plan changed");
                if (ok) setPlanDialogOpen(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={creditDialogOpen} onOpenChange={setCreditDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Issue account credit</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Amount (USD)</Label>
              <Input type="number" min="0.01" step="0.01" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Textarea value={creditReason} onChange={(e) => setCreditReason(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={busy || !creditAmount || !creditReason.trim()}
              onClick={async () => {
                const amountCents = Math.round(parseFloat(creditAmount) * 100);
                const ok = await runAction({ action: "ISSUE_CREDIT", amountCents, reason: creditReason.trim() }, "Credit issued");
                if (ok) {
                  setCreditDialogOpen(false);
                  setCreditAmount("");
                  setCreditReason("");
                }
              }}
            >
              Issue credit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={trialDialogOpen} onOpenChange={setTrialDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Extend trial</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Days</Label>
            <Input type="number" min="1" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
          </div>
          <DialogFooter>
            <Button
              disabled={busy}
              onClick={async () => {
                const ok = await runAction({ action: "EXTEND_TRIAL", days: parseInt(trialDays, 10) }, "Trial extended");
                if (ok) setTrialDialogOpen(false);
              }}
            >
              Extend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
