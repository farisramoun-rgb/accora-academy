"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import type { FailurePoint } from "@/types/topic-content";

interface MostStudentsFailEditorProps {
  points: FailurePoint[];
  onChange: (points: FailurePoint[]) => void;
}

export function MostStudentsFailEditor({ points, onChange }: MostStudentsFailEditorProps) {
  function addPoint() {
    onChange([...points, { id: `failure-${Date.now()}`, insight: "", wrongExample: "", rightExample: "" }]);
  }
  function updatePoint(index: number, patch: Partial<FailurePoint>) {
    onChange(points.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }
  function removePoint(index: number) {
    onChange(points.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2">
      {points.map((p, index) => (
        <div key={p.id} className="space-y-2 rounded-lg border p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Q{index + 1}</span>
            <Button type="button" size="icon-sm" variant="ghost" className="ml-auto" onClick={() => removePoint(index)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
          <Input
            placeholder="Insight — e.g. Focus on WHAT to measure instead of WHY we measure it"
            value={p.insight}
            onChange={(e) => updatePoint(index, { insight: e.target.value })}
          />
          <Textarea
            placeholder="❌ Wrong — a real example of how students phrase/approach this incorrectly"
            value={p.wrongExample}
            onChange={(e) => updatePoint(index, { wrongExample: e.target.value })}
            rows={2}
          />
          <Textarea
            placeholder="✅ Right — the corrected phrasing/approach"
            value={p.rightExample}
            onChange={(e) => updatePoint(index, { rightExample: e.target.value })}
            rows={2}
          />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addPoint}>
        <Plus className="h-4 w-4" />
        Add Failure Point
      </Button>
    </div>
  );
}
