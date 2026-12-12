import { UserX, X, Check } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import type { FailurePoint } from "@/types/topic-content";

interface MostStudentsFailSectionProps {
  points: FailurePoint[];
  number?: number;
  isArabic?: boolean;
}

export function MostStudentsFailSection({ points, number, isArabic }: MostStudentsFailSectionProps) {
  return (
    <div>
      <SectionHeader
        icon={UserX}
        label="Most Students Fail"
        number={number}
        iconClassName="text-red-600 dark:text-red-400"
        chipClassName="bg-red-100 dark:bg-red-950/40"
      />
      <div className="space-y-3">
        {points.map((p, index) => {
          const insight = (isArabic && p.insightAr) || p.insight;
          const wrong = (isArabic && p.wrongExampleAr) || p.wrongExample;
          const right = (isArabic && p.rightExampleAr) || p.rightExample;
          return (
            <div key={p.id} className="rounded-xl border bg-card p-4">
              <p className="font-semibold">
                <span className="text-primary">Q{index + 1}:</span> {insight}
              </p>
              {(wrong || right) && (
                <div className="mt-3 space-y-2">
                  {wrong && (
                    <div className="flex gap-2">
                      <X className="h-4 w-4 shrink-0 text-destructive" />
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Wrong:</span> &ldquo;{wrong}&rdquo;
                      </p>
                    </div>
                  )}
                  {right && (
                    <div className="flex gap-2">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Right:</span> &ldquo;{right}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
