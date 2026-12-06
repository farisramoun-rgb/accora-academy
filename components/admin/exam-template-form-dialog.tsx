"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import type { BankQuestion } from "@/types/question-bank";
import type { SectionWeightEntry } from "@/types/exam-template";

export interface CertOption {
  id: string;
  name: string;
}

export interface ExamTemplateEditable {
  id: string;
  title: string;
  description: string | null;
  examType: string;
  certificationId: string | null;
  timeLimit: number | null;
  questionCount: number;
  passingScore: number;
  sectionWeighting: SectionWeightEntry[] | null;
  releaseAt: string | null;
  isPublished: boolean;
  poolQuestions?: { question: BankQuestion }[];
}

interface ExamTemplateFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certifications: CertOption[];
  initial?: ExamTemplateEditable | null;
  onSubmit: (data: Record<string, unknown>, questionIds: string[]) => Promise<void>;
}

export function ExamTemplateFormDialog({
  open,
  onOpenChange,
  certifications,
  initial,
  onSubmit,
}: ExamTemplateFormDialogProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [examType, setExamType] = useState(initial?.examType ?? "MOCK");
  const [certificationId, setCertificationId] = useState(initial?.certificationId ?? "");
  const [timeLimit, setTimeLimit] = useState(initial?.timeLimit ? String(initial.timeLimit) : "");
  const [questionCount, setQuestionCount] = useState(String(initial?.questionCount ?? 10));
  const [passingScore, setPassingScore] = useState(String(initial?.passingScore ?? 70));
  const [releaseAt, setReleaseAt] = useState(initial?.releaseAt ? initial.releaseAt.slice(0, 10) : "");
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? false);
  const [weighting, setWeighting] = useState<SectionWeightEntry[]>(initial?.sectionWeighting ?? []);
  const [saving, setSaving] = useState(false);

  const [availableQuestions, setAvailableQuestions] = useState<BankQuestion[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set((initial?.poolQuestions ?? []).map((p) => p.question.id))
  );

  useEffect(() => {
    if (!open) return;
    const url = certificationId
      ? `/api/admin/questions?certificationId=${certificationId}`
      : "/api/admin/questions";
    fetch(url)
      .then((res) => res.json())
      .then((data) => setAvailableQuestions(data.data ?? []));
  }, [open, certificationId]);

  const topicsInPool = useMemo(() => {
    const map = new Map<string, string>();
    availableQuestions
      .filter((q) => selectedIds.has(q.id) && q.topic)
      .forEach((q) => map.set(q.topic!.id, q.topic!.title));
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [availableQuestions, selectedIds]);

  function toggleQuestion(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addWeightRow() {
    if (topicsInPool.length === 0) return;
    setWeighting((prev) => [...prev, { topicId: topicsInPool[0].id, topicTitle: topicsInPool[0].title, count: 1 }]);
  }
  function updateWeightRow(index: number, patch: Partial<SectionWeightEntry>) {
    setWeighting((prev) => prev.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  }
  function removeWeightRow(index: number) {
    setWeighting((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!title.trim() || !questionCount) return;
    setSaving(true);

    const data = {
      title: title.trim(),
      description: description || null,
      examType,
      certificationId: certificationId || null,
      timeLimit: timeLimit ? Number(timeLimit) : null,
      questionCount: Number(questionCount),
      passingScore: Number(passingScore) || 70,
      sectionWeighting: weighting.length > 0 ? weighting : null,
      releaseAt: releaseAt || null,
      isPublished,
    };

    await onSubmit(data, Array.from(selectedIds));
    setSaving(false);
  }

  const weightSum = weighting.reduce((sum, w) => sum + w.count, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Exam Template" : "Create Exam Template"}</DialogTitle>
          <DialogDescription>
            Define the rules, assign a question pool, and optionally schedule availability.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. FAR Mock Exam 1" />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={examType} onValueChange={(v) => v && setExamType(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MOCK">Mock Exam</SelectItem>
                  <SelectItem value="PRACTICE">Practice Test</SelectItem>
                  <SelectItem value="CUSTOM">Custom Exam</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Certification</Label>
              <Select value={certificationId} onValueChange={(v) => setCertificationId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="None">
                    {(value: string) => certifications.find((c) => c.id === value)?.name ?? "None"}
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
              <Label>Release Date (optional)</Label>
              <Input type="date" value={releaseAt} onChange={(e) => setReleaseAt(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Time Limit (min)</Label>
              <Input type="number" value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} placeholder="No limit" />
            </div>
            <div className="space-y-1.5">
              <Label># Questions</Label>
              <Input type="number" min={1} value={questionCount} onChange={(e) => setQuestionCount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Passing Score (%)</Label>
              <Input type="number" min={0} max={100} value={passingScore} onChange={(e) => setPassingScore(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
            Published (available to students once released)
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Question Pool ({selectedIds.size} selected)</Label>
            </div>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-2">
              {availableQuestions.length === 0 ? (
                <p className="p-2 text-sm text-muted-foreground">No questions in the bank yet for this certification.</p>
              ) : (
                availableQuestions.map((q) => (
                  <label key={q.id} className="flex items-center gap-2 rounded p-1.5 text-sm hover:bg-muted/50">
                    <Checkbox checked={selectedIds.has(q.id)} onCheckedChange={() => toggleQuestion(q.id)} />
                    <span className="min-w-0 flex-1 truncate">{q.question}</span>
                    <Badge variant="outline">{q.type}</Badge>
                    <Badge variant="secondary">{q.difficulty}</Badge>
                    {q.topic && <span className="shrink-0 text-xs text-muted-foreground">{q.topic.title}</span>}
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>
                Section Weighting (optional — pulls this many questions per topic when a student starts;{" "}
                {weightSum}/{questionCount})
              </Label>
              <Button type="button" size="sm" variant="outline" onClick={addWeightRow} disabled={topicsInPool.length === 0}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
            {weighting.map((w, i) => (
              <div key={i} className="flex items-center gap-2">
                <Select
                  value={w.topicId}
                  onValueChange={(v) => {
                    const t = topicsInPool.find((t) => t.id === v);
                    if (t) updateWeightRow(i, { topicId: t.id, topicTitle: t.title });
                  }}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue>
                      {(value: string) => topicsInPool.find((t) => t.id === value)?.title ?? ""}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {topicsInPool.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min={1}
                  value={w.count}
                  onChange={(e) => updateWeightRow(i, { count: Number(e.target.value) || 1 })}
                  className="w-20"
                />
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeWeightRow(i)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || !title.trim()}>
            {saving ? "Saving..." : initial ? "Save Changes" : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
