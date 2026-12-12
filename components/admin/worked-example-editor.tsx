"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import { ContentBlocksEditor } from "@/components/admin/block-editor";
import type { WorkedExample, WorkedExampleStep } from "@/types/topic-content";

interface WorkedExampleEditorProps {
  value: WorkedExample;
  onChange: (value: WorkedExample) => void;
}

export function WorkedExampleEditor({ value, onChange }: WorkedExampleEditorProps) {
  function addGiven() {
    onChange({ ...value, given: [...value.given, ""] });
  }
  function updateGiven(index: number, text: string) {
    onChange({ ...value, given: value.given.map((g, i) => (i === index ? text : g)) });
  }
  function removeGiven(index: number) {
    onChange({ ...value, given: value.given.filter((_, i) => i !== index) });
  }

  function addStep() {
    const step: WorkedExampleStep = { id: `step-${Date.now()}`, text: "", reasoning: "" };
    onChange({ ...value, steps: [...value.steps, step] });
  }
  function updateStep(index: number, patch: Partial<WorkedExampleStep>) {
    onChange({ ...value, steps: value.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  }
  function removeStep(index: number) {
    onChange({ ...value, steps: value.steps.filter((_, i) => i !== index) });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Scenario (optional)</Label>
        <Textarea
          placeholder="A short setup, e.g. a company/character scenario..."
          value={value.scenario ?? ""}
          onChange={(e) => onChange({ ...value, scenario: e.target.value })}
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Given</Label>
        {value.given.map((g, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input placeholder="e.g. Revenue = $500,000" value={g} onChange={(e) => updateGiven(i, e.target.value)} />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeGiven(i)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addGiven}>
          <Plus className="h-4 w-4" />
          Add Given
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label>Steps</Label>
        {value.steps.map((step, i) => (
          <div key={step.id} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Step {i + 1}</span>
              <Button type="button" size="icon-sm" variant="ghost" className="ml-auto" onClick={() => removeStep(i)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <Textarea
              placeholder="Step title (or the full step text when there are no blocks)..."
              value={step.text}
              onChange={(e) => updateStep(i, { text: e.target.value })}
              rows={2}
            />
            <Input
              placeholder="Reasoning (optional)"
              value={step.reasoning ?? ""}
              onChange={(e) => updateStep(i, { reasoning: e.target.value })}
            />
            <div className="space-y-1.5">
              <Label>Step blocks (lists / tables)</Label>
              <ContentBlocksEditor
                blocks={step.blocks ?? []}
                onChange={(blocks) => updateStep(i, { blocks })}
              />
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addStep}>
          <Plus className="h-4 w-4" />
          Add Step
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label>Conclusion</Label>
        <Textarea
          placeholder="The final, complete answer..."
          value={value.conclusion}
          onChange={(e) => onChange({ ...value, conclusion: e.target.value })}
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Exam Insight (optional)</Label>
        <Textarea
          placeholder="The trap or key takeaway for the exam..."
          value={value.examInsight ?? ""}
          onChange={(e) => onChange({ ...value, examInsight: e.target.value })}
          rows={2}
        />
      </div>
    </div>
  );
}
