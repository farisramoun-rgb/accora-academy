"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus } from "lucide-react";
import type { LearningObjective } from "@/types/topic-content";

interface LearningObjectivesEditorProps {
  objectives: LearningObjective[];
  onChange: (objectives: LearningObjective[]) => void;
}

export function LearningObjectivesEditor({ objectives, onChange }: LearningObjectivesEditorProps) {
  function addObjective() {
    onChange([...objectives, { id: `objective-${Date.now()}`, text: "" }]);
  }
  function updateObjective(id: string, patch: Partial<LearningObjective>) {
    onChange(objectives.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }
  function removeObjective(id: string) {
    onChange(objectives.filter((o) => o.id !== id));
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">By the end of this topic, you will be able to:</p>
      {objectives.map((o, i) => (
        <div key={o.id} className="flex items-start gap-2">
          <span className="mt-2 w-5 shrink-0 text-center text-xs text-muted-foreground">{i + 1}</span>
          <div className="flex-1 space-y-1.5">
            <Input placeholder="e.g. Apply the five-step revenue recognition model" value={o.text} onChange={(e) => updateObjective(o.id, { text: e.target.value })} />
            <Input dir="rtl" placeholder="Arabic (optional)" value={o.textAr ?? ""} onChange={(e) => updateObjective(o.id, { textAr: e.target.value })} />
          </div>
          <Button type="button" size="icon-sm" variant="ghost" className="mt-0.5" onClick={() => removeObjective(o.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addObjective}>
        <Plus className="h-4 w-4" />
        Add Objective
      </Button>
    </div>
  );
}
