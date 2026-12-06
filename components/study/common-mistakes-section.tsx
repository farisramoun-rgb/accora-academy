import { TriangleAlert, X, Check, Lightbulb } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import type { CommonMistake } from "@/types/topic-content";

export function CommonMistakesSection({ mistakes, number }: { mistakes: CommonMistake[]; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={TriangleAlert}
        label="Common Mistakes"
        number={number}
        iconClassName="text-orange-600 dark:text-orange-400"
        chipClassName="bg-orange-100 dark:bg-orange-950/40"
      />
      <div className="space-y-3">
        {mistakes.map((m) => (
          <div key={m.id} className="rounded-xl border bg-card p-4">
            <div className="flex gap-2">
              <X className="h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm">{m.mistake}</p>
            </div>
            <div className="mt-2 flex gap-2">
              <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm">{m.correction}</p>
            </div>
            {m.why && (
              <div className="mt-2 flex gap-2 text-muted-foreground">
                <Lightbulb className="h-4 w-4 shrink-0" />
                <p className="text-xs">{m.why}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
