"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { FileText, Video, ListChecks, Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Create-only: full editing (rich content, Arabic translation, resources, version history) now
// lives on the dedicated page at app/admin/topics/[id]/page.tsx, reachable from the topic list.

export type TopicTemplate = "STANDARD" | "VIDEO" | "QUIZ";

const TEMPLATES: { key: TopicTemplate; label: string; description: string; icon: typeof FileText }[] = [
  { key: "STANDARD", label: "Standard Lesson", description: "Text-based reading content", icon: FileText },
  { key: "VIDEO", label: "Video Lesson", description: "Video walkthrough content", icon: Video },
  { key: "QUIZ", label: "Quiz / MCQ Topic", description: "Interactive practice questions", icon: ListChecks },
];

export interface ChapterOption {
  id: string;
  title: string;
  certificationId: string;
  certificationName: string;
  bookId: string;
  bookTitle: string;
}

export interface CertificationOption {
  id: string;
  name: string;
}

export interface BookOption {
  id: string;
  title: string;
  certificationId: string;
}

interface TopicFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chapters?: ChapterOption[];
  certifications?: CertificationOption[];
  books?: BookOption[];
  defaultChapterId?: string;
  onSubmit: (data: {
    chapterId: string;
    title: string;
    content: string;
    template: TopicTemplate;
    isPublished: boolean;
  }) => Promise<void>;
}

export function TopicFormDialog({
  open,
  onOpenChange,
  chapters = [],
  certifications = [],
  books = [],
  defaultChapterId,
  onSubmit,
}: TopicFormDialogProps) {
  const [template, setTemplate] = useState<TopicTemplate>("STANDARD");

  const defaultChapter = defaultChapterId ? chapters.find((c) => c.id === defaultChapterId) : undefined;
  const [certificationId, setCertificationId] = useState(defaultChapter?.certificationId ?? "");
  const [bookId, setBookId] = useState(defaultChapter?.bookId ?? "");
  const [chapterId, setChapterId] = useState(defaultChapter?.id ?? "");

  const bookOptions = books.filter((b) => b.certificationId === certificationId);
  const chapterOptionsForBook = chapters.filter((c) => c.bookId === bookId);

  function handleCertificationChange(id: string) {
    setCertificationId(id);
    setBookId("");
    setChapterId("");
  }

  function handleBookChange(id: string) {
    setBookId(id);
    setChapterId("");
  }

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!title.trim() || !chapterId) return;
    setSaving(true);
    await onSubmit({ chapterId, title: title.trim(), content, template, isPublished });
    setSaving(false);
    setTitle("");
    setContent("");
    setIsPublished(false);
    setTemplate("STANDARD");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Topic</DialogTitle>
          <DialogDescription>Pick a starter template, then fill in the details.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTemplate(t.key)}
                className={cn(
                  "relative rounded-lg border p-3 text-left transition-colors",
                  template === t.key ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                )}
              >
                {template === t.key && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
                <t.icon className="h-4 w-4 text-muted-foreground" />
                <p className="mt-1.5 text-xs font-medium">{t.label}</p>
                <p className="text-[11px] text-muted-foreground">{t.description}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="certification">Certification</Label>
              <Select value={certificationId} onValueChange={(v) => v && handleCertificationChange(v)}>
                <SelectTrigger id="certification" className="w-full">
                  <SelectValue placeholder="Select">
                    {(value: string) => certifications.find((c) => c.id === value)?.name ?? "Select"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {certifications.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="book">Book</Label>
              <Select value={bookId} onValueChange={(v) => v && handleBookChange(v)}>
                <SelectTrigger id="book" className="w-full">
                  <SelectValue placeholder="Select">
                    {(value: string) => bookOptions.find((b) => b.id === value)?.title ?? "Select"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {bookOptions.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="chapter">Chapter</Label>
              <Select value={chapterId} onValueChange={(value) => setChapterId(value ?? "")}>
                <SelectTrigger id="chapter" className="w-full">
                  <SelectValue placeholder="Select">
                    {(value: string) => chapterOptionsForBook.find((c) => c.id === value)?.title ?? "Select"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {chapterOptionsForBook.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Revenue Recognition" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="content">Description</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Short intro paragraph shown under the title..."
              rows={3}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
            Published
          </label>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || !title.trim() || !chapterId}>
            {saving ? "Creating..." : "Create Topic"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
