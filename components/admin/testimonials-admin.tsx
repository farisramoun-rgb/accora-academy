"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, ArrowUp, ArrowDown, Pencil, Trash2, Check, EyeOff, Star } from "lucide-react";

interface Testimonial {
  id: string;
  name: string;
  role: string;
  quote: string;
  rating: number | null;
  approved: boolean;
  order: number;
}

type DraftKey = "new" | string;

interface Draft {
  name: string;
  role: string;
  quote: string;
  rating: string; // form field; "" = no rating
}

const emptyDraft: Draft = { name: "", role: "", quote: "", rating: "" };

export function TestimonialsAdmin() {
  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DraftKey | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/testimonials");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load");
      setItems(json.data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load once on mount; state is only set after the awaited fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const startNew = () => {
    setEditing("new");
    setDraft(emptyDraft);
  };

  const startEdit = (t: Testimonial) => {
    setEditing(t.id);
    setDraft({ name: t.name, role: t.role, quote: t.quote, rating: t.rating?.toString() ?? "" });
  };

  const cancel = () => {
    setEditing(null);
    setDraft(emptyDraft);
  };

  const parseRating = (): number | null => {
    if (draft.rating.trim() === "") return null;
    const n = Number(draft.rating);
    return Number.isFinite(n) ? Math.max(1, Math.min(5, Math.round(n))) : null;
  };

  const save = async () => {
    if (!draft.name.trim() || !draft.role.trim() || !draft.quote.trim()) {
      toast.error("Name, role, and quote are required");
      return;
    }
    setSaving(true);
    try {
      const isNew = editing === "new";
      const res = await fetch(
        isNew ? "/api/admin/testimonials" : `/api/admin/testimonials/${editing}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            role: draft.role,
            quote: draft.quote,
            rating: parseRating(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save");
      toast.success(isNew ? "Testimonial added" : "Testimonial saved");
      cancel();
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const patch = async (id: string, data: Partial<Testimonial>) => {
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    // Swap the two rows' order values.
    const a = items[index];
    const b = items[target];
    patch(a.id, { order: b.order });
    patch(b.id, { order: a.order });
  };

  const remove = async (t: Testimonial) => {
    if (!confirm(`Delete testimonial from ${t.name}?`)) return;
    try {
      const res = await fetch(`/api/admin/testimonials/${t.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to delete");
      toast.success("Testimonial deleted");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  if (loading) return <Loading />;

  const form = (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Role / certification</Label>
            <Input
              value={draft.role}
              placeholder="CPA Candidate"
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Quote</Label>
          <Textarea value={draft.quote} rows={3} onChange={(e) => setDraft({ ...draft, quote: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Rating (1–5, optional)</Label>
          <Input
            type="number"
            min={1}
            max={5}
            className="w-28"
            value={draft.rating}
            onChange={(e) => setDraft({ ...draft, rating: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={cancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Testimonials"
        description="Only approved testimonials appear on the marketing landing. Nothing is published without your approval."
      >
        {editing !== "new" && (
          <Button onClick={startNew}>
            <Plus className="mr-1 h-4 w-4" />
            Add testimonial
          </Button>
        )}
      </PageHeader>

      {editing === "new" && form}

      {items.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted-foreground">
          No testimonials yet. The landing testimonials section stays hidden until you add and approve one.
        </p>
      )}

      <div className="space-y-3">
        {items.map((t, index) =>
          editing === t.id ? (
            <div key={t.id}>{form}</div>
          ) : (
            <Card key={t.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {t.name}
                    <span className="text-sm font-normal text-muted-foreground">· {t.role}</span>
                    {t.approved ? (
                      <Badge variant="default">Approved</Badge>
                    ) : (
                      <Badge variant="secondary">Pending</Badge>
                    )}
                    {t.rating != null && (
                      <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                        {t.rating}
                        <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
                      </span>
                    )}
                  </CardTitle>
                  <p className="truncate text-sm text-muted-foreground">&ldquo;{t.quote}&rdquo;</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="Move down">
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant={t.approved ? "outline" : "default"}
                    onClick={() => patch(t.id, { approved: !t.approved })}
                  >
                    {t.approved ? (
                      <>
                        <EyeOff className="mr-1 h-3.5 w-3.5" />
                        Unapprove
                      </>
                    ) : (
                      <>
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Approve
                      </>
                    )}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => startEdit(t)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(t)} aria-label="Delete">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
