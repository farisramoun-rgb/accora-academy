"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Pencil, Plus, Trash2, RotateCcw, Mail, CheckCircle2, XCircle } from "lucide-react";
import { PricingPlanEditDialog, type AdminPricingPlan } from "@/components/admin/pricing-plan-edit-dialog";
import { DiscountCodeCreateDialog } from "@/components/admin/discount-code-create-dialog";
import { REFUND_AUTO_APPROVE_THRESHOLD_CENTS } from "@/lib/support-constants";

interface DiscountCode {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENT" | "FIXED";
  value: number;
  redemptionCount: number;
  maxRedemptions: number | null;
  expiresAt: string | null;
  isActive: boolean;
  stripeCouponId: string | null;
}

interface Payment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  description: string | null;
  createdAt: string;
  refundedAt: string | null;
  user: { id: string; name: string | null; email: string | null };
}

interface RefundRequestRow {
  id: string;
  amount: number;
  reason: string | null;
  createdAt: string;
  requestedBy: { id: string; name: string | null; email: string | null };
  payment: { id: string; description: string | null; user: { id: string; name: string | null; email: string | null } };
}

interface IntegrationStatus {
  stripe: {
    secretKeyConfigured: boolean;
    secretKeyPreview: string | null;
    webhookSecretConfigured: boolean;
    proPriceIdConfigured: boolean;
    elitePriceIdConfigured: boolean;
    unlimitedPriceIdConfigured: boolean;
  };
  email: {
    resendConfigured: boolean;
    resendKeyPreview: string | null;
  };
}

function formatCents(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function AdminMonetizationPage() {
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<AdminPricingPlan[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pendingRefunds, setPendingRefunds] = useState<RefundRequestRow[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  const [editingPlan, setEditingPlan] = useState<AdminPricingPlan | null>(null);
  const [discountDialogOpen, setDiscountDialogOpen] = useState(false);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [paymentSearch, setPaymentSearch] = useState("");

  const loadAll = useCallback(async () => {
    const [p, d, pay, r, i] = await Promise.all([
      fetch("/api/admin/monetization/plans").then((r) => r.json()),
      fetch("/api/admin/monetization/discounts").then((r) => r.json()),
      fetch("/api/admin/monetization/payments").then((r) => r.json()),
      fetch("/api/admin/monetization/refund-requests").then((r) => r.json()),
      fetch("/api/admin/monetization/integrations").then((r) => r.json()),
    ]);
    setPlans(p.data ?? []);
    setDiscounts(d.data ?? []);
    setPayments(pay.data ?? []);
    setPendingRefunds(r.data ?? []);
    setIntegrations(i.data ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function toggleDiscountActive(discount: DiscountCode) {
    const res = await fetch(`/api/admin/monetization/discounts/${discount.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !discount.isActive }),
    });
    if (res.ok) {
      toast.success(discount.isActive ? "Code deactivated" : "Code activated");
      loadAll();
    }
  }

  async function deleteDiscount(discount: DiscountCode) {
    if (!confirm(`Delete discount code ${discount.code}? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/monetization/discounts/${discount.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Discount code deleted");
      loadAll();
    }
  }

  async function handleRefund(payment: Payment) {
    if (!confirm(`Refund ${formatCents(payment.amount)} to ${payment.user.email ?? payment.user.name}?`)) return;
    setRefundingId(payment.id);
    const res = await fetch(`/api/admin/monetization/payments/${payment.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Admin-initiated refund" }),
    });
    const data = await res.json().catch(() => ({}));
    setRefundingId(null);
    if (!res.ok) {
      toast.error(data.error || "Refund failed");
      return;
    }
    toast.success("Payment refunded");
    loadAll();
  }

  async function handleReviewRefundRequest(request: RefundRequestRow, decision: "APPROVE" | "DENY") {
    if (decision === "APPROVE" && !confirm(`Approve refund of ${formatCents(request.amount)} to ${request.payment.user.email ?? request.payment.user.name}?`)) {
      return;
    }
    setReviewingId(request.id);
    const res = await fetch(`/api/admin/monetization/refund-requests/${request.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json().catch(() => ({}));
    setReviewingId(null);
    if (!res.ok) {
      toast.error(data.error || "Could not review this refund request");
      return;
    }
    toast.success(decision === "APPROVE" ? "Refund approved and processed" : "Refund request denied");
    loadAll();
  }

  async function handleTestEmail() {
    setTestingEmail(true);
    const res = await fetch("/api/admin/monetization/integrations/test-email", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setTestingEmail(false);
    if (!res.ok) {
      toast.error(data.error || "Test email failed");
      return;
    }
    toast.success("Test email sent — check your inbox");
  }

  const filteredPayments = paymentSearch
    ? payments.filter(
        (p) =>
          p.user.email?.toLowerCase().includes(paymentSearch.toLowerCase()) ||
          p.user.name?.toLowerCase().includes(paymentSearch.toLowerCase())
      )
    : payments;

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Monetization & Business" description="Pricing, promotions, refunds, and billing integrations." />

      <Tabs defaultValue="plans">
        <TabsList variant="line">
          <TabsTrigger value="plans">Pricing Plans</TabsTrigger>
          <TabsTrigger value="discounts">Discount Codes</TabsTrigger>
          <TabsTrigger value="refunds">Refunds</TabsTrigger>
          <TabsTrigger value="pending-refunds">
            Pending Refunds
            {pendingRefunds.length > 0 && <Badge variant="destructive" className="ml-1.5">{pendingRefunds.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {plans.map((plan) => (
              <Card key={plan.id} className={plan.isPopular ? "border-primary" : ""}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {plan.name}
                        {plan.isPopular && <Badge>Popular</Badge>}
                        {!plan.isActive && <Badge variant="secondary">Hidden</Badge>}
                      </CardTitle>
                      <CardDescription>{plan.description}</CardDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setEditingPlan(plan)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-2xl font-bold">
                    {formatCents(plan.priceMonthly)}
                    <span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    {plan.features.slice(0, 4).map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                    {plan.features.length > 4 && <li>+{plan.features.length - 4} more</li>}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="discounts" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setDiscountDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              New Discount Code
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              {discounts.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No discount codes yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Discount</TableHead>
                      <TableHead>Redemptions</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {discounts.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">
                          {d.code}
                          {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                          {!d.stripeCouponId && (
                            <p className="text-xs text-amber-600">Not linked to Stripe — cannot be applied at checkout</p>
                          )}
                        </TableCell>
                        <TableCell>{d.discountType === "PERCENT" ? `${d.value}%` : formatCents(d.value)}</TableCell>
                        <TableCell>
                          {d.redemptionCount}
                          {d.maxRedemptions ? ` / ${d.maxRedemptions}` : ""}
                        </TableCell>
                        <TableCell>{d.expiresAt ? new Date(d.expiresAt).toLocaleDateString() : "—"}</TableCell>
                        <TableCell>
                          <Badge variant={d.isActive ? "default" : "secondary"}>{d.isActive ? "Active" : "Inactive"}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => toggleDiscountActive(d)}>
                            {d.isActive ? "Deactivate" : "Activate"}
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => deleteDiscount(d)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="refunds" className="mt-4 space-y-4">
          <Input
            placeholder="Search by name or email..."
            value={paymentSearch}
            onChange={(e) => setPaymentSearch(e.target.value)}
            className="max-w-xs"
          />
          <Card>
            <CardContent className="p-0">
              {filteredPayments.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No payments recorded yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <p className="font-medium">{p.user.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{p.user.email}</p>
                        </TableCell>
                        <TableCell>{formatCents(p.amount)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              p.status === "SUCCEEDED" ? "default" : p.status === "REFUNDED" ? "secondary" : "destructive"
                            }
                          >
                            {p.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{new Date(p.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell className="text-right">
                          {p.status === "SUCCEEDED" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={refundingId === p.id}
                              onClick={() => handleRefund(p)}
                            >
                              <RotateCcw className="h-4 w-4" />
                              {refundingId === p.id ? "Refunding..." : "Refund"}
                            </Button>
                          ) : p.status === "REFUNDED" ? (
                            <span className="text-xs text-muted-foreground">
                              Refunded {p.refundedAt ? new Date(p.refundedAt).toLocaleDateString() : ""}
                            </span>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending-refunds" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Above-threshold refund requests</CardTitle>
              <CardDescription>
                Support agents can refund payments up to ${(REFUND_AUTO_APPROVE_THRESHOLD_CENTS / 100).toFixed(0)} directly. Anything larger lands here for approval.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {pendingRefunds.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No refund requests waiting on approval.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Requested by</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingRefunds.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <p className="font-medium">{r.payment.user.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{r.payment.user.email}</p>
                        </TableCell>
                        <TableCell>{formatCents(r.amount)}</TableCell>
                        <TableCell className="text-sm">{r.requestedBy.name ?? r.requestedBy.email}</TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-muted-foreground">{r.reason ?? "—"}</TableCell>
                        <TableCell>{new Date(r.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={reviewingId === r.id}
                            onClick={() => handleReviewRefundRequest(r, "DENY")}
                          >
                            Deny
                          </Button>
                          <Button
                            size="sm"
                            disabled={reviewingId === r.id}
                            onClick={() => handleReviewRefundRequest(r, "APPROVE")}
                          >
                            {reviewingId === r.id ? "Working..." : "Approve"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment Gateway — Stripe</CardTitle>
              <CardDescription>Read-only status. Keys are configured via environment variables, not editable here.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <IntegrationRow
                label="Secret key"
                configured={integrations?.stripe.secretKeyConfigured ?? false}
                preview={integrations?.stripe.secretKeyPreview}
              />
              <IntegrationRow label="Webhook secret" configured={integrations?.stripe.webhookSecretConfigured ?? false} />
              <IntegrationRow label="Pro plan price ID" configured={integrations?.stripe.proPriceIdConfigured ?? false} />
              <IntegrationRow label="Elite plan price ID" configured={integrations?.stripe.elitePriceIdConfigured ?? false} />
              <IntegrationRow
                label="Unlimited plan price ID"
                configured={integrations?.stripe.unlimitedPriceIdConfigured ?? false}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Email Provider — Resend</CardTitle>
              <CardDescription>Send a real test email to verify the integration works end to end.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <IntegrationRow
                label="API key"
                configured={integrations?.email.resendConfigured ?? false}
                preview={integrations?.email.resendKeyPreview}
              />
              <Button variant="outline" size="sm" onClick={handleTestEmail} disabled={testingEmail}>
                <Mail className="h-4 w-4" />
                {testingEmail ? "Sending..." : "Send test email to myself"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PricingPlanEditDialog
        open={!!editingPlan}
        onOpenChange={(open) => !open && setEditingPlan(null)}
        plan={editingPlan}
        onSaved={loadAll}
      />
      <DiscountCodeCreateDialog open={discountDialogOpen} onOpenChange={setDiscountDialogOpen} onCreated={loadAll} />
    </div>
  );
}

function IntegrationRow({
  label,
  configured,
  preview,
}: {
  label: string;
  configured: boolean;
  preview?: string | null;
}) {
  return (
    <div className="flex items-center justify-between border-b py-2 last:border-0">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        {preview && <code className="text-xs text-muted-foreground">{preview}</code>}
        {configured ? (
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="h-3 w-3" /> Configured
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" /> Not configured
          </Badge>
        )}
      </span>
    </div>
  );
}
