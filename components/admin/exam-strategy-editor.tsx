"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { TextItemListEditor } from "@/components/admin/block-editor";
import type { ExamStrategy, ExamStrategyTrigger, TextItem, WeightLevel } from "@/types/topic-content";

const WEIGHT_OPTIONS: WeightLevel[] = ["LOW", "MEDIUM", "HIGH"];

interface ExamStrategyEditorProps {
  value: ExamStrategy;
  onChange: (value: ExamStrategy) => void;
}

export function ExamStrategyEditor({ value, onChange }: ExamStrategyEditorProps) {
  function addTrigger() {
    const trigger: ExamStrategyTrigger = { id: `trigger-${Date.now()}`, trigger: "", action: "" };
    onChange({ ...value, triggers: [...value.triggers, trigger] });
  }
  function updateTrigger(index: number, patch: Partial<ExamStrategyTrigger>) {
    onChange({ ...value, triggers: value.triggers.map((t, i) => (i === index ? { ...t, ...patch } : t)) });
  }
  function removeTrigger(index: number) {
    onChange({ ...value, triggers: value.triggers.filter((_, i) => i !== index) });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Frequency on the exam</Label>
        <Select
          value={value.frequency ?? ""}
          onValueChange={(v) => onChange({ ...value, frequency: (v as WeightLevel) || undefined })}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            {WEIGHT_OPTIONS.map((w) => (
              <SelectItem key={w} value={w}>
                {w.charAt(0) + w.slice(1).toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Triggers (&ldquo;If you see... &rarr; think...&rdquo;)</Label>
        {value.triggers.map((t, i) => (
          <div key={t.id} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Input
                placeholder="If you see..."
                value={t.trigger}
                onChange={(e) => updateTrigger(i, { trigger: e.target.value })}
              />
              <Input
                placeholder="...think"
                value={t.action}
                onChange={(e) => updateTrigger(i, { action: e.target.value })}
              />
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeTrigger(i)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <Input
              placeholder="Your answer (optional) — the exact answer this trigger points to"
              value={t.answer ?? ""}
              onChange={(e) => updateTrigger(i, { answer: e.target.value })}
            />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addTrigger}>
          <Plus className="h-4 w-4" />
          Add Trigger
        </Button>
      </div>

      <div className="space-y-3">
        <Label>Shortcuts (grouped)</Label>
        {(value.shortcuts ?? []).map((group, gi) => (
          <div key={group.id ?? gi} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Group title, e.g. Computation Shortcuts"
                value={group.title ?? ""}
                onChange={(e) =>
                  onChange({
                    ...value,
                    shortcuts: (value.shortcuts ?? []).map((g, j) => (j === gi ? { ...g, title: e.target.value } : g)),
                  })
                }
              />
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => onChange({ ...value, shortcuts: (value.shortcuts ?? []).filter((_, j) => j !== gi) })}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <TextItemListEditor
              items={(group.items ?? []) as TextItem[]}
              onChange={(items) =>
                onChange({
                  ...value,
                  shortcuts: (value.shortcuts ?? []).map((g, j) => (j === gi ? { ...g, items } : g)),
                })
              }
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange({ ...value, shortcuts: [...(value.shortcuts ?? []), { id: `shortcut-${Date.now()}`, title: "", items: [] }] })
          }
        >
          <Plus className="h-4 w-4" />
          Add Shortcut Group
        </Button>
      </div>

      <TextItemListEditor
        label="Memory Aids & Shortcuts"
        items={value.memoryAids ?? []}
        onChange={(items) => onChange({ ...value, memoryAids: items })}
      />
      <TextItemListEditor
        label="Computation Shortcuts"
        items={value.computationShortcuts ?? []}
        onChange={(items) => onChange({ ...value, computationShortcuts: items })}
      />
      <TextItemListEditor
        label="Managerial Interpretation"
        items={value.managerialInterpretation ?? []}
        onChange={(items) => onChange({ ...value, managerialInterpretation: items })}
      />
      <TextItemListEditor
        label="Elimination Strategy"
        items={value.eliminationStrategy ?? []}
        onChange={(items) => onChange({ ...value, eliminationStrategy: items })}
      />
      <TextItemListEditor
        label="Time Management"
        items={value.timeManagement ?? []}
        onChange={(items) => onChange({ ...value, timeManagement: items })}
      />
      <TextItemListEditor
        label="Why Most Students Fail"
        items={value.failReasons ?? []}
        onChange={(items) => onChange({ ...value, failReasons: items })}
      />

      <div className="space-y-1.5">
        <Label>Exam Trap (optional)</Label>
        <Textarea
          placeholder="A specific trap the exam sets on this topic..."
          value={value.trap ?? ""}
          onChange={(e) => onChange({ ...value, trap: e.target.value })}
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Shortcut (optional)</Label>
        <Textarea
          placeholder="A time-saving shortcut for the exam..."
          value={value.shortcut ?? ""}
          onChange={(e) => onChange({ ...value, shortcut: e.target.value })}
          rows={2}
        />
      </div>
    </div>
  );
}
