"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Presentation, Calculator, FileText, IdCard } from "lucide-react";
import type { AttachmentKind, AttachmentRecord } from "@/types/topic-content";
import { ATTACHMENT_KIND_LABELS } from "@/types/topic-content";

const ATTACHMENT_KIND_ICON: Record<AttachmentKind, typeof Presentation> = {
  SLIDES: Presentation,
  FORMULA_SHEET: Calculator,
  WORKED_EXAMPLE: FileText,
  REFERENCE_CARD: IdCard,
};

interface AttachmentsEditorProps {
  topicId?: string;
  chapterId?: string;
  allowedKinds: AttachmentKind[];
}

export function AttachmentsEditor({ topicId, chapterId, allowedKinds }: AttachmentsEditorProps) {
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<AttachmentKind>(allowedKinds[0]);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const parentParam = topicId ? `topicId=${topicId}` : `chapterId=${chapterId}`;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const res = await fetch(`/api/admin/attachments?${parentParam}`);
      const data = await res.json();
      if (!cancelled) setAttachments(data.data ?? []);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [parentParam]);

  async function addAttachment() {
    if (!url.trim() || !label.trim()) return;
    setSaving(true);
    const res = await fetch("/api/admin/attachments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, label: label.trim(), url: url.trim(), topicId, chapterId }),
    });
    const data = await res.json();
    if (res.ok) {
      setAttachments((prev) => [...prev, data.data]);
      setUrl("");
      setLabel("");
    }
    setSaving(false);
  }

  async function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    await fetch(`/api/admin/attachments/${id}`, { method: "DELETE" });
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading attachments...</p>;

  return (
    <div className="space-y-2">
      {attachments.map((a) => {
        const Icon = ATTACHMENT_KIND_ICON[a.kind];
        return (
          <div key={a.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs">
              {ATTACHMENT_KIND_LABELS[a.kind]}
            </span>
            <span className="truncate">{a.label}</span>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => removeAttachment(a.id)}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-2">
        <Select value={kind} onValueChange={(v) => v && setKind(v as AttachmentKind)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {allowedKinds.map((k) => (
              <SelectItem key={k} value={k}>
                {ATTACHMENT_KIND_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} className="min-w-32 flex-1" />
        <Input placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} className="min-w-32 flex-1" />
        <Button type="button" variant="outline" size="sm" onClick={addAttachment} disabled={!url.trim() || !label.trim() || saving}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
    </div>
  );
}
