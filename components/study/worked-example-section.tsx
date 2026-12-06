import { Calculator, TriangleAlert } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import type { WorkedExample } from "@/types/topic-content";

export function WorkedExampleSection({ example, number }: { example: WorkedExample; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={Calculator}
        label="Worked Example"
        number={number}
        iconClassName="text-teal-600 dark:text-teal-400"
        chipClassName="bg-teal-100 dark:bg-teal-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {example.scenario && <p className="text-sm text-foreground/90">{example.scenario}</p>}

        {example.given.length > 0 && (
          <div className="rounded-lg bg-muted/60 p-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Given</p>
            <ul className="space-y-1 text-sm">
              {example.given.map((g, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-muted-foreground">&bull;</span>
                  {g}
                </li>
              ))}
            </ul>
          </div>
        )}

        {example.steps.length > 0 && (
          <ol className="space-y-3">
            {example.steps.map((step, i) => (
              <li key={step.id} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-950/50 dark:text-teal-400">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm">{step.text}</p>
                  {step.reasoning && (
                    <p className="mt-0.5 text-xs text-muted-foreground">We do this because {step.reasoning}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {example.conclusion && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Conclusion
            </p>
            <p className="text-sm font-medium">{example.conclusion}</p>
          </div>
        )}

        {example.examInsight && (
          <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-destructive">Exam Insight</p>
              <p className="mt-0.5 text-foreground/90">{example.examInsight}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
