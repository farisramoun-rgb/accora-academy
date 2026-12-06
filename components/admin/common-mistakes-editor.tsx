"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import type { CommonMistake } from "@/types/topic-content";

interface CommonMistakesEditorProps {
  mistakes: CommonMistake[];
  onChange: (mistakes: CommonMistake[]) => void;
}

export function CommonMistakesEditor({ mistakes, onChange }: CommonMistakesEditorProps) {
  function addMistake() {
    onChange([...mistakes, { id: `mistake-${Date.now()}`, mistake: "", correction: "", why: "" }]);
  }
  function updateMistake(index: number, patch: Partial<CommonMistake>) {
    onChange(mistakes.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }
  function removeMistake(index: number) {
    onChange(mistakes.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2">
      {mistakes.map((m, index) => (
        <div key={m.id} className="space-y-2 rounded-lg border p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Mistake {index + 1}</span>
            <Button type="button" size="icon-sm" variant="ghost" className="ml-auto" onClick={() => removeMistake(index)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
          <Input
            placeholder="❌ Mistake — what students get wrong"
            value={m.mistake}
            onChange={(e) => updateMistake(index, { mistake: e.target.value })}
          />
          <Input
            placeholder="✅ Correction — what's actually right"
            value={m.correction}
            onChange={(e) => updateMistake(index, { correction: e.target.value })}
          />
          <Textarea
            placeholder="💡 Why it happens (optional)"
            value={m.why ?? ""}
            onChange={(e) => updateMistake(index, { why: e.target.value })}
            rows={2}
          />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addMistake}>
        <Plus className="h-4 w-4" />
        Add Common Mistake
      </Button>
    </div>
  );
}
