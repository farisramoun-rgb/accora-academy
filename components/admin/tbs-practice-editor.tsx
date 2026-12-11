"use client";

import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { TbsPractice } from "@/types/topic-content";

export function TbsPracticeEditor({
  value,
  onChange,
}: {
  value: TbsPractice;
  onChange: (value: TbsPractice) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Prompt</Label>
        <Textarea
          placeholder="The TBS / mini-essay question..."
          value={value.prompt}
          onChange={(e) => onChange({ ...value, prompt: e.target.value })}
          rows={4}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Model Answer</Label>
        <Textarea
          placeholder="The model answer, in paragraphs..."
          value={value.modelAnswer}
          onChange={(e) => onChange({ ...value, modelAnswer: e.target.value })}
          rows={8}
        />
      </div>
    </div>
  );
}
