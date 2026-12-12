"use client";

import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ContentBlocksEditor } from "@/components/admin/block-editor";
import type { ScenarioApplication } from "@/types/topic-content";

export function ScenarioApplicationEditor({
  value,
  onChange,
}: {
  value: ScenarioApplication;
  onChange: (value: ScenarioApplication) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Scenario</Label>
        <Textarea
          placeholder="The scenario setup..."
          value={value.scenario ?? ""}
          onChange={(e) => onChange({ ...value, scenario: e.target.value })}
          rows={4}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Analysis Blocks</Label>
        <ContentBlocksEditor blocks={value.blocks ?? []} onChange={(blocks) => onChange({ ...value, blocks })} />
      </div>
      <div className="space-y-1.5">
        <Label>Key Insight (optional)</Label>
        <Textarea
          placeholder="The integrated takeaway..."
          value={value.insight ?? ""}
          onChange={(e) => onChange({ ...value, insight: e.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}
