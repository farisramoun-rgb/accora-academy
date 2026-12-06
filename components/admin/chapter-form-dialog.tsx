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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Paperclip, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { AttachmentsEditor } from "@/components/admin/attachments-editor";

export interface ChapterOption {
  id: string;
  title: string;
}

export interface BookOption {
  id: string;
  title: string;
}

export interface EditableChapter {
  id: string;
  title: string;
  description: string | null;
  isPublished: boolean;
  prerequisiteChapterId: string | null;
  unlockThreshold: number | null;
  bookId: string;
}

interface ChapterFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  otherChapters: ChapterOption[];
  books: BookOption[];
  defaultBookId?: string;
  initial?: EditableChapter | null;
  onSubmit: (data: {
    title: string;
    description: string | null;
    isPublished: boolean;
    prerequisiteChapterId: string | null;
    unlockThreshold: number | null;
    bookId: string;
  }) => Promise<void>;
}

export function ChapterFormDialog({ open, onOpenChange, otherChapters, books, defaultBookId, initial, onSubmit }: ChapterFormDialogProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? false);
  const [prerequisiteChapterId, setPrerequisiteChapterId] = useState(initial?.prerequisiteChapterId ?? "");
  const [unlockThreshold, setUnlockThreshold] = useState(
    initial?.unlockThreshold !== null && initial?.unlockThreshold !== undefined ? String(initial.unlockThreshold) : "80"
  );
  const [bookId, setBookId] = useState(initial?.bookId ?? defaultBookId ?? "");
  const [saving, setSaving] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);

  async function handleSubmit() {
    if (!title.trim() || !bookId) return;
    setSaving(true);
    await onSubmit({
      title: title.trim(),
      description: description || null,
      isPublished,
      prerequisiteChapterId: prerequisiteChapterId || null,
      unlockThreshold: prerequisiteChapterId ? Number(unlockThreshold) || 80 : null,
      bookId,
    });
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Module" : "Add Module"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Book</Label>
            <Select value={bookId} onValueChange={(v) => v && setBookId(v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a book">
                  {(value: string) => books.find((b) => b.id === value)?.title ?? "Select a book"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {books.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Module 2: Auditing" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
            Published
          </label>

          <div className="space-y-1.5">
            <Label>Prerequisite Module (optional)</Label>
            <Select
              value={prerequisiteChapterId || "NONE"}
              onValueChange={(v) => setPrerequisiteChapterId(v === "NONE" ? "" : v ?? "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="None">
                  {(value: string) =>
                    value === "NONE" || !value
                      ? "None — always unlocked"
                      : otherChapters.find((c) => c.id === value)?.title ?? "None"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">None — always unlocked</SelectItem>
                {otherChapters.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {prerequisiteChapterId && (
            <div className="space-y-1.5">
              <Label>Unlock Threshold (% topics completed in prerequisite)</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={unlockThreshold}
                onChange={(e) => setUnlockThreshold(e.target.value)}
              />
            </div>
          )}

          {initial && (
            <Collapsible open={attachmentsOpen} onOpenChange={setAttachmentsOpen} className="rounded-lg border p-3">
              <CollapsibleTrigger className="flex w-full items-center justify-between text-sm font-medium">
                <span className="flex items-center gap-2">
                  <Paperclip className="h-4 w-4" />
                  Resources (Formula Sheets, Reference Cards)
                </span>
                <ChevronDown className={cn("h-4 w-4 transition-transform", attachmentsOpen && "rotate-180")} />
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3">
                <AttachmentsEditor
                  chapterId={initial.id}
                  allowedKinds={["FORMULA_SHEET", "REFERENCE_CARD"]}
                />
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || !title.trim() || !bookId}>
            {saving ? "Saving..." : initial ? "Save Changes" : "Create Module"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
