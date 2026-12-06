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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import {
  SECTION_META,
  SECTION_TYPES,
  type FieldDef,
  type SectionType,
} from "@/components/landing/schemas";

interface Section {
  id: string;
  page: string;
  type: string;
  order: number;
  isVisible: boolean;
  content: Record<string, unknown>;
}

const PAGE = "home";

// ---- Generic, schema-driven field editing ----

type Obj = Record<string, unknown>;

function LeafInput({
  field,
  value,
  onChange,
}: {
  field: Extract<FieldDef, { kind: "text" | "textarea" | "number" | "select" }>;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (field.kind === "textarea") {
    return (
      <Textarea
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
      />
    );
  }
  if (field.kind === "number") {
    return (
      <Input
        type="number"
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
      />
    );
  }
  if (field.kind === "select") {
    return (
      <Select value={String(value ?? "")} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Select…" />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((opt) => (
            <SelectItem key={opt} value={opt}>
              {opt}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return (
    <Input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
  );
}

function FieldsEditor({
  fields,
  values,
  onChange,
}: {
  fields: FieldDef[];
  values: Obj;
  onChange: (next: Obj) => void;
}) {
  const setKey = (key: string, v: unknown) => onChange({ ...values, [key]: v });

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        if (field.kind === "group") {
          const groupVal = (values[field.key] as Obj) ?? {};
          return (
            <div key={field.key} className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-medium">{field.label}</p>
              <FieldsEditor
                fields={field.fields}
                values={groupVal}
                onChange={(next) => setKey(field.key, next)}
              />
            </div>
          );
        }

        if (field.kind === "list") {
          const items = (values[field.key] as Obj[]) ?? [];
          const addItem = () => {
            const blank: Obj = {};
            for (const f of field.itemFields) {
              blank[f.key] = f.kind === "number" ? 0 : "";
            }
            setKey(field.key, [...items, blank]);
          };
          const updateItem = (idx: number, next: Obj) =>
            setKey(field.key, items.map((it, i) => (i === idx ? next : it)));
          const removeItem = (idx: number) =>
            setKey(field.key, items.filter((_, i) => i !== idx));

          return (
            <div key={field.key} className="rounded-lg border p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">{field.label}</p>
                <Button type="button" size="sm" variant="outline" onClick={addItem}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add
                </Button>
              </div>
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="relative rounded-md border bg-muted/30 p-3">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="absolute right-1 top-1 h-6 w-6"
                      onClick={() => removeItem(idx)}
                      aria-label="Remove item"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                    <FieldsEditor
                      fields={field.itemFields}
                      values={item}
                      onChange={(next) => updateItem(idx, next)}
                    />
                  </div>
                ))}
                {items.length === 0 && (
                  <p className="text-sm text-muted-foreground">No items yet.</p>
                )}
              </div>
            </div>
          );
        }

        return (
          <div key={field.key} className="space-y-1.5">
            <Label>{field.label}</Label>
            <LeafInput
              field={field}
              value={values[field.key]}
              onChange={(v) => setKey(field.key, v)}
            />
          </div>
        );
      })}
    </div>
  );
}

// ---- Main editor ----

export function LandingEditor() {
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Obj>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/landing?page=${PAGE}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load");
      setSections(json.data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fetch sections once on mount. State is only set after the awaited fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const startEdit = (section: Section) => {
    setEditingId(section.id);
    setDraft(structuredClone(section.content));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft({});
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/landing/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: draft }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save");
      toast.success("Section saved");
      cancelEdit();
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const toggleVisible = async (section: Section) => {
    try {
      const res = await fetch(`/api/admin/landing/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: !section.isVisible }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const reordered = [...sections];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setSections(reordered);
    try {
      const res = await fetch(`/api/admin/landing`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: PAGE, orderedIds: reordered.map((s) => s.id) }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to reorder");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to reorder");
      load();
    }
  };

  const addSection = async (type: SectionType) => {
    try {
      const res = await fetch(`/api/admin/landing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: PAGE, type }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to add");
      toast.success(`Added ${SECTION_META[type].label}`);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add");
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this section?")) return;
    try {
      const res = await fetch(`/api/admin/landing/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to delete");
      toast.success("Section deleted");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="space-y-6">
      <PageHeader title="Landing Page" description="Reorder, show/hide, and edit the marketing homepage sections.">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>
              <Plus className="mr-1 h-4 w-4" />
              Add section
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {SECTION_TYPES.map((type) => (
              <DropdownMenuItem key={type} onClick={() => addSection(type)}>
                {SECTION_META[type].label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      {sections.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No sections yet. The homepage is showing built-in defaults — add a section to start customizing.
        </p>
      )}

      <div className="space-y-3">
        {sections.map((section, index) => {
          const meta = SECTION_META[section.type as SectionType];
          const isEditing = editingId === section.id;
          return (
            <Card key={section.id} className={section.isVisible ? "" : "opacity-60"}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle className="text-base">
                  {meta?.label ?? section.type}
                  {!meta && <span className="ml-2 text-xs text-destructive">(unknown type)</span>}
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => move(index, 1)} disabled={index === sections.length - 1} aria-label="Move down">
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => toggleVisible(section)} aria-label={section.isVisible ? "Hide" : "Show"}>
                    {section.isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  {meta && (
                    <Button size="icon" variant="ghost" onClick={() => (isEditing ? cancelEdit() : startEdit(section))} aria-label="Edit">
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => remove(section.id)} aria-label="Delete">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              {isEditing && meta && (
                <CardContent className="space-y-4 border-t pt-4">
                  <FieldsEditor fields={meta.fields} values={draft} onChange={setDraft} />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={cancelEdit} disabled={saving}>
                      Cancel
                    </Button>
                    <Button onClick={() => saveEdit(section.id)} disabled={saving}>
                      {saving ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
