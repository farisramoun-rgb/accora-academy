import { Fragment } from "react";
import { Calculator, FileBarChart } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { BlockView, RichText } from "@/components/study/content-blocks";
import { containsExamInsight, splitExamInsightSegments } from "@/lib/exam-insight";
import { splitTextIntoTables } from "@/lib/conclusion-tables";
import { contentBlockHasContent, type ContentBlock, type WorkedExample } from "@/types/topic-content";

/** Violet exam-insight callout, matching the concept-section exam insight cards. */
function ExamInsightCard({ text }: { text: string }) {
  return (
    <div className="flex gap-2 rounded-lg border border-violet-200 bg-violet-50 p-3 dark:border-violet-900 dark:bg-violet-950/30">
      <FileBarChart className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-400">Exam Insight</p>
        <div className="mt-0.5 text-sm"><RichText text={text} /></div>
      </div>
    </div>
  );
}

/** Renders a step's blocks, lifting "Exam insight:" passages buried in text blocks
 *  into their own cards in place. Empty blocks render nothing. */
function StepBlocks({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="mt-2 space-y-5">
      {blocks.map((block) => {
        if (!contentBlockHasContent(block) && !block.title) return null;
        if ((block.kind === "text" || block.kind === "notes") && block.text && containsExamInsight(block.text)) {
          return (
            <div key={block.id} className="space-y-3">
              {block.title ? <h4 className="mb-2 text-sm font-semibold text-foreground">{block.title}</h4> : null}
              {splitExamInsightSegments(block.text).map((segment, i) =>
                segment.kind === "examInsight" ? (
                  <ExamInsightCard key={i} text={segment.text} />
                ) : (
                  <RichText key={i} text={segment.text} />
                ),
              )}
            </div>
          );
        }
        return <BlockView key={block.id} block={block} />;
      })}
    </div>
  );
}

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

/** Renders conclusion prose with summary line-runs ("Revenues — $40,000" ×8) as
 *  real tables instead of a text wall. */
function ConclusionBody({ text }: { text: string }) {
  const segments = splitTextIntoTables(text);
  return (
    <div className="space-y-3">
      {segments.map((segment, i) =>
        segment.kind === "table" ? (
          <BlockView key={i} block={{ id: `conclusion-table-${i}`, kind: "table", rows: segment.rows }} />
        ) : (
          <RichText key={i} text={segment.text} />
        ),
      )}
    </div>
  );
}

export function WorkedExampleSection({ example, number }: { example: WorkedExample; number?: number }) {
  const conclusionSegments = example.conclusion ? splitExamInsightSegments(example.conclusion) : [];
  const conclusionText = conclusionSegments
    .filter((segment) => segment.kind === "text")
    .map((segment) => segment.text)
    .join("\n\n");
  const conclusionInsights = conclusionSegments.filter((segment) => segment.kind === "examInsight");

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
                      <StepBlocks blocks={step.blocks!} />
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

        {conclusionText && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Conclusion
            </p>
            <ConclusionBody text={conclusionText} />
          </div>
        )}

        {conclusionInsights.map((segment, i) => (
          <ExamInsightCard key={i} text={segment.text} />
        ))}

        {example.examInsight && <ExamInsightCard text={example.examInsight} />}
      </div>
    </div>
  );
}
