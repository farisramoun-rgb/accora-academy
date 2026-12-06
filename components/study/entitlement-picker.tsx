"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { CheckCircle2 } from "lucide-react";

interface BookOption {
  id: string;
  title: string;
}

interface CertificationOption {
  id: string;
  name: string;
  slug: string;
  books: BookOption[];
}

interface CurrentGrant {
  certificationId: string;
  certificationName: string;
  bookId: string | null;
  bookTitle: string | null;
}

interface EntitlementData {
  plan: string;
  certAccessType: "SECTION" | "FULL_CERT" | "ALL";
  maxCertifications: number | null;
  languages: readonly string[];
  currentGrants: CurrentGrant[];
  certifications: CertificationOption[];
}

export function EntitlementPicker() {
  const [data, setData] = useState<EntitlementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // For SECTION (Starter): single cert + single book
  const [sectionCertId, setSectionCertId] = useState("");
  const [sectionBookId, setSectionBookId] = useState("");

  // For FULL_CERT (Pro/Elite): a set of selected certification IDs
  const [selectedCertIds, setSelectedCertIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/entitlements");
    const json = await res.json();
    const d: EntitlementData = json.data;
    setData(d);

    if (d.certAccessType === "SECTION") {
      const g = d.currentGrants[0];
      setSectionCertId(g?.certificationId ?? "");
      setSectionBookId(g?.bookId ?? "");
    } else {
      setSelectedCertIds(new Set(d.currentGrants.map((g) => g.certificationId)));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function toggleCert(certId: string) {
    if (!data) return;
    setSelectedCertIds((prev) => {
      const next = new Set(prev);
      if (next.has(certId)) {
        next.delete(certId);
      } else {
        if (data.maxCertifications && next.size >= data.maxCertifications) {
          toast.error(`Your plan allows up to ${data.maxCertifications} certification${data.maxCertifications === 1 ? "" : "s"}.`);
          return prev;
        }
        next.add(certId);
      }
      return next;
    });
  }

  async function handleSave() {
    if (!data) return;
    setSaving(true);

    const selections =
      data.certAccessType === "SECTION"
        ? sectionCertId && sectionBookId
          ? [{ certificationId: sectionCertId, bookId: sectionBookId }]
          : []
        : Array.from(selectedCertIds).map((certificationId) => ({ certificationId }));

    const res = await fetch("/api/entitlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selections }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      toast.error(json.error ?? "Could not save your selection.");
      return;
    }
    toast.success("Certifications updated");
    load();
  }

  if (loading || !data) return null;

  if (data.plan === "UNLIMITED") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            All Certifications Included
          </CardTitle>
          <CardDescription>
            Your Unlimited plan includes every certification, including new ones as they're added — no selection needed.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const sectionCert = data.certifications.find((c) => c.id === sectionCertId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Your Certifications</CardTitle>
        <CardDescription>
          {data.certAccessType === "SECTION"
            ? "Your plan includes one section. Choose which certification and section you want."
            : `Your plan includes ${data.maxCertifications} certification${data.maxCertifications === 1 ? "" : "s"}, fully unlocked. Choose which one${data.maxCertifications === 1 ? "" : "s"}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.certAccessType === "SECTION" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Certification</Label>
              <Select
                value={sectionCertId}
                onValueChange={(v) => {
                  if (!v) return;
                  setSectionCertId(v);
                  setSectionBookId("");
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select">
                    {(value: string) => data.certifications.find((c) => c.id === value)?.name ?? "Select"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {data.certifications.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <Select value={sectionBookId} onValueChange={(v) => v && setSectionBookId(v)}>
                <SelectTrigger className="w-full" disabled={!sectionCertId}>
                  <SelectValue placeholder="Select">
                    {(value: string) => sectionCert?.books.find((b) => b.id === value)?.title ?? "Select"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(sectionCert?.books ?? []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {selectedCertIds.size} / {data.maxCertifications} selected
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {data.certifications.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-muted/50"
                >
                  <Checkbox checked={selectedCertIds.has(c.id)} onCheckedChange={() => toggleCert(c.id)} />
                  {c.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {data.currentGrants.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {data.currentGrants.map((g) => (
              <Badge key={g.certificationId} variant="secondary">
                {g.certificationName}
                {g.bookTitle ? ` — ${g.bookTitle}` : ""}
              </Badge>
            ))}
          </div>
        )}

        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Selection"}
        </Button>
      </CardContent>
    </Card>
  );
}
