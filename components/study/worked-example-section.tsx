import { Fragment } from "react";
import { Calculator, TriangleAlert } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { ContentBlocks, RichText } from "@/components/study/content-blocks";
import type { WorkedExample } from "@/types/topic-content";

function GivenList({ given }: { given: string[] }) {
  const rows: Array<{ heading?: string; label: string; value?: string }> = [];
  for (const item of given) {
    const segments = item.includes(" | ") ? item.split(" | ").map((s) => s.trim()).filter(Boolean) : [item];
    for (const seg of segments) {
      const idx = seg.indexOf(": ");
      if (idx > 0 && seg.slice(0, idx).length <= 60) {
        rows.push({ label: seg.slice(0, idx), value: seg.slice(idx + 2) });
      } else if (rows.length === 0 || /[.!?]$/.test(seg)) {
        rows.push({ heading: seg, label: "" });
      } else {
        rows.push({ heading: seg, label: "" });
      }
    }
  }

  return (
    <div className="rounded-lg bg-muted/60 p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Given</p>
      <dl className="space-y-1.5 text-sm">
        {rows.map((row, i) =>
          row.heading ? (
            <Fragment key={i}>
              <dt className="pt-1 font-semibold text-foreground">{row.heading}</dt>
              <dd className="hidden" />
            </Fragment>
          ) : (
            <div key={i} className="flex flex-wrap gap-x-2">
              <dt className="font-medium text-foreground">{row.label}:</dt>
              <dd className="text-foreground/90">{row.value}</dd>
            </div>
          ),
        )}
      </dl>
    </div>
  );
}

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
        {example.scenario && <RichText text={example.scenario} />}

        {example.given.length > 0 && <GivenList given={example.given} />}

        {example.steps.length > 0 && (
          <ol className="space-y-4">
            {example.steps.map((step, i) => (
              <li key={step.id} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-950/50 dark:text-teal-400">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {(step.blocks?.length ?? 0) > 0 ? (
                    <>
                      <p className="text-sm font-semibold text-foreground">{step.text}</p>
                      <ContentBlocks blocks={step.blocks!} className="mt-2" />
                    </>
                  ) : step.text.length > 95 ? (
                    <RichText text={step.text} />
                  ) : (
                    <p className="text-sm font-semibold text-foreground">{step.text}</p>
                  )}
                  {step.reasoning && (
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">{step.reasoning}</p>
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
            <RichText text={example.conclusion} />
          </div>
        )}

        {example.examInsight && (
          <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-destructive">Exam Insight</p>
              <div className="mt-0.5"><RichText text={example.examInsight} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
