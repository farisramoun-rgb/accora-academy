"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export interface AdminPricingPlan {
  id: string;
  planKey: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  features: string[];
  isActive: boolean;
  isPopular: boolean;
}

interface PricingPlanEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: AdminPricingPlan | null;
  onSaved: () => void;
}

export function PricingPlanEditDialog({ open, onOpenChange, plan, onSaved }: PricingPlanEditDialogProps) {
  const [name, setName] = useState(plan?.name ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [priceMonthly, setPriceMonthly] = useState(plan ? (plan.priceMonthly / 100).toString() : "0");
  const [features, setFeatures] = useState(plan?.features.join("\n") ?? "");
  const [isActive, setIsActive] = useState(plan?.isActive ?? true);
  const [isPopular, setIsPopular] = useState(plan?.isPopular ?? false);
  const [saving, setSaving] = useState(false);

  if (!plan) return null;

  async function handleSave() {
    if (!plan) return;
    const dollars = Number(priceMonthly);
    if (Number.isNaN(dollars) || dollars < 0) {
      toast.error("Enter a valid monthly price");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/admin/monetization/plans/${plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        priceMonthly: Math.round(dollars * 100),
        features: features.split("\n").map((f) => f.trim()).filter(Boolean),
        isActive,
        isPopular,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Failed to save plan");
      return;
    }
    toast.success("Plan updated");
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {plan.planKey} Plan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Display Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input value={description ?? ""} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Monthly Price (USD)</Label>
            <Input type="number" min="0" step="1" value={priceMonthly} onChange={(e) => setPriceMonthly(e.target.value)} />
            {plan.planKey !== "STARTER" && plan.planKey !== "FREE" && (
              <p className="text-xs text-muted-foreground">
                This updates the displayed price only. The amount actually charged is controlled by the
                Stripe Price linked via STRIPE_{plan.planKey}_PRICE_ID — update that in Stripe to change real billing.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Features (one per line)</Label>
            <Textarea rows={5} value={features} onChange={(e) => setFeatures(e.target.value)} />
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Active (shown on pricing page)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isPopular} onChange={(e) => setIsPopular(e.target.checked)} />
              Mark as "Most Popular"
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
