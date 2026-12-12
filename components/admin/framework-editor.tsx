"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { ContentBlocksEditor } from "@/components/admin/block-editor";
import type { Framework, FrameworkStep } from "@/types/topic-content";

interface FrameworkEditorProps {
  value: Framework;
  onChange: (value: Framework) => void;
}

export function FrameworkEditor({ value, onChange }: FrameworkEditorProps) {
  function addStep() {
    const step: FrameworkStep = { id: `fstep-${Date.now()}`, text: "" };
    onChange({ ...value, steps: [...(value.steps ?? []), step] });
  }
  function updateStep(index: number, text: string) {
    onChange({ ...value, steps: (value.steps ?? []).map((s, i) => (i === index ? { ...s, text } : s)) });
  }
  function removeStep(index: number) {
    onChange({ ...value, steps: (value.steps ?? []).filter((_, i) => i !== index) });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Mnemonic</Label>
          <Input
            placeholder={'e.g. "REGL ALE"'}
            value={value.mnemonic ?? ""}
            onChange={(e) => onChange({ ...value, mnemonic: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>What it stands for</Label>
          <Input
            placeholder="What each letter means..."
            value={value.mnemonicMeaning ?? ""}
            onChange={(e) => onChange({ ...value, mnemonicMeaning: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Content Blocks (paragraphs, lists, tables — as in the document)</Label>
        <ContentBlocksEditor blocks={value.blocks ?? []} onChange={(blocks) => onChange({ ...value, blocks })} />
      </div>

      <div className="space-y-1.5">
        <Label>Step-by-step framework (legacy)</Label>
        {(value.steps ?? []).map((step, i) => (
          <div key={step.id} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-center text-xs text-muted-foreground">{i + 1}</span>
            <Input placeholder="A step in the process..." value={step.text} onChange={(e) => updateStep(i, e.target.value)} />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeStep(i)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addStep}>
          <Plus className="h-4 w-4" />
          Add Step
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label>Diagrams, decision trees & summary tables (optional)</Label>
        <MarkdownEditor
          value={value.notes ?? ""}
          onChange={(v) => onChange({ ...value, notes: v })}
          rows={5}
          placeholder="Markdown — use a fenced code block for ASCII diagrams, or a table for a summary table."
        />
      </div>
    </div>
  );
}
