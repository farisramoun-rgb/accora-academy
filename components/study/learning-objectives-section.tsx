import { Target } from "lucide-react";
import type { LearningObjective } from "@/types/topic-content";

export function LearningObjectivesSection({ objectives, isArabic }: { objectives: LearningObjective[]; isArabic: boolean }) {
  return (
    <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
      <Target className="h-5 w-5 shrink-0 text-primary" />
      <div>
        <p className="text-sm font-semibold text-primary">Learning Objective{objectives.length > 1 ? "s" : ""}</p>
        <p className="mt-1 text-sm">By the end of this topic, you will be able to:</p>
        {objectives.length === 1 ? (
          <p className="text-sm text-muted-foreground">
            {isArabic && objectives[0].textAr ? objectives[0].textAr : objectives[0].text}
          </p>
        ) : (
          <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
            {objectives.map((o) => (
              <li key={o.id}>{isArabic && o.textAr ? o.textAr : o.text}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
