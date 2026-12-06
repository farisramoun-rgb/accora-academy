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
import { Check, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BankQuestion, ProblemType, QuestionDifficulty, QuestionType, TbsTask } from "@/types/question-bank";

export interface TopicOption {
  id: string;
  title: string;
  certificationName: string;
  certificationId: string;
}

interface QuestionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topics: TopicOption[];
  initial?: BankQuestion | null;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}

function emptyTask(): TbsTask {
  return { prompt: "", answer: "", explanation: "" };
}

export function QuestionFormDialog({ open, onOpenChange, topics, initial, onSubmit }: QuestionFormDialogProps) {
  const [type, setType] = useState<QuestionType>(initial?.type ?? "MCQ");
  const [topicId, setTopicId] = useState(initial?.topicId ?? "");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(initial?.difficulty ?? "MEDIUM");
  const [problemType, setProblemType] = useState<ProblemType | "">(initial?.problemType ?? "");
  const [questionText, setQuestionText] = useState(initial?.question ?? "");
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? false);
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState<string[]>(initial?.options ?? ["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(
    initial?.options && initial.correctAnswer ? initial.options.indexOf(initial.correctAnswer) : 0
  );
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");
  const [rationale, setRationale] = useState<string[]>(
    initial?.distractorRationale ?? ["", "", "", ""]
  );

  const [tbsScenario, setTbsScenario] = useState(initial?.tbsScenario ?? "");
  const [tbsTasks, setTbsTasks] = useState<TbsTask[]>(
    initial?.tbsTasks && initial.tbsTasks.length > 0 ? initial.tbsTasks : [emptyTask()]
  );

  function updateOption(index: number, value: string) {
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));
  }
  function updateRationale(index: number, value: string) {
    setRationale((prev) => prev.map((r, i) => (i === index ? value : r)));
  }
  function updateTask(index: number, patch: Partial<TbsTask>) {
    setTbsTasks((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }
  function addTask() {
    setTbsTasks((prev) => [...prev, emptyTask()]);
  }
  function removeTask(index: number) {
    setTbsTasks((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!questionText.trim()) return;
    setSaving(true);

    const topic = topics.find((t) => t.id === topicId);

    const payload: Record<string, unknown> = {
      type,
      topicId: topicId || null,
      certificationId: topic?.certificationId ?? null,
      difficulty,
      problemType: problemType || null,
      question: questionText.trim(),
      isPublished,
    };

    if (type === "MCQ") {
      const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
      payload.options = cleanOptions;
      payload.correctAnswer = options[correctIndex]?.trim();
      payload.explanation = explanation || null;
      payload.distractorRationale = rationale;
    } else {
      payload.tbsScenario = tbsScenario || null;
      payload.tbsTasks = tbsTasks.filter((t) => t.prompt.trim() && t.answer.trim());
    }

    await onSubmit(payload);
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Question" : "Create Question"}</DialogTitle>
          <DialogDescription>
            {type === "MCQ"
              ? "Multiple choice question with one correct answer."
              : "Task-based simulation: a scenario with one or more short-answer tasks."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => v && setType(v as QuestionType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MCQ">MCQ</SelectItem>
                  <SelectItem value="TBS">TBS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={(v) => v && setDifficulty(v as QuestionDifficulty)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EASY">Easy</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HARD">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Problem Type</Label>
              <Select
                value={problemType || "NONE"}
                onValueChange={(v) => setProblemType(v === "NONE" ? "" : (v as ProblemType))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unclassified</SelectItem>
                  <SelectItem value="CONCEPTUAL">Conceptual</SelectItem>
                  <SelectItem value="CALCULATION">Calculation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Topic</Label>
              <Select value={topicId} onValueChange={(v) => setTopicId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="None">
                    {(value: string) => {
                      const t = topics.find((t) => t.id === value);
                      return t ? `${t.certificationName} — ${t.title}` : "None";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {topics.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.certificationName} — {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{type === "MCQ" ? "Question" : "Scenario Overview"}</Label>
            <Textarea
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              rows={3}
              placeholder={type === "MCQ" ? "Question text..." : "Short summary of this simulation..."}
            />
          </div>

          {type === "MCQ" ? (
            <div className="space-y-2">
              <Label>Options &amp; Correct Answer</Label>
              {options.map((opt, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCorrectIndex(i)}
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs",
                        correctIndex === i ? "border-emerald-500 bg-emerald-500 text-white" : "text-muted-foreground"
                      )}
                      title="Mark as correct answer"
                    >
                      {correctIndex === i ? <Check className="h-3.5 w-3.5" /> : String.fromCharCode(65 + i)}
                    </button>
                    <Input
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      value={opt}
                      onChange={(e) => updateOption(i, e.target.value)}
                    />
                  </div>
                  {correctIndex !== i && (
                    <Input
                      className="ml-8"
                      placeholder="Distractor rationale (why a student might wrongly pick this)"
                      value={rationale[i] ?? ""}
                      onChange={(e) => updateRationale(i, e.target.value)}
                    />
                  )}
                </div>
              ))}

              <div className="space-y-1.5 pt-2">
                <Label>Explanation</Label>
                <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={2} />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Scenario</Label>
                <Textarea
                  value={tbsScenario}
                  onChange={(e) => setTbsScenario(e.target.value)}
                  rows={4}
                  placeholder="Full scenario / case details the student works through..."
                />
              </div>

              <Label>Tasks</Label>
              {tbsTasks.map((task, i) => (
                <div key={i} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Task {i + 1}</p>
                    {tbsTasks.length > 1 && (
                      <Button type="button" size="icon-xs" variant="ghost" onClick={() => removeTask(i)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <Input
                    placeholder="Task prompt"
                    value={task.prompt}
                    onChange={(e) => updateTask(i, { prompt: e.target.value })}
                  />
                  <Input
                    placeholder="Expected answer"
                    value={task.answer}
                    onChange={(e) => updateTask(i, { answer: e.target.value })}
                  />
                  <Textarea
                    placeholder="Explanation (optional)"
                    value={task.explanation}
                    onChange={(e) => updateTask(i, { explanation: e.target.value })}
                    rows={2}
                  />
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addTask}>
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={isPublished} onCheckedChange={(v) => setIsPublished(!!v)} />
            Published (available for exams)
          </label>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || !questionText.trim()}>
            {saving ? "Saving..." : initial ? "Save Changes" : "Create Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
