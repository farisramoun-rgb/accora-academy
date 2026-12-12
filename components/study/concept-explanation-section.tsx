import { BookOpen, FileText, MessageCircle, Lightbulb, FileBarChart, NotebookPen, Scale, Brain } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { ConceptSimulator } from "@/components/study/concept-simulator";
import { ContentBlocks, RichText } from "@/components/study/content-blocks";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ConceptPart, ConceptSection } from "@/types/topic-content";
import { cn } from "@/lib/utils";

interface ConceptExplanationSectionProps {
  sections: ConceptSection[];
  isArabic: boolean;
  fallbackTitle: string;
  number?: number;
}

const PART_STYLES: Record<string, { label: string; box: string; iconClassName: string; labelClassName: string }> = {
  definition: {
    label: "Definition",
    box: "rounded-xl border bg-muted/40 p-4",
    iconClassName: "text-muted-foreground",
    labelClassName: "text-muted-foreground",
  },
  plainLanguage: {
    label: "In Plain Language",
    box: "rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30",
    iconClassName: "text-emerald-600 dark:text-emerald-400",
    labelClassName: "text-emerald-700 dark:text-emerald-400",
  },
  example: {
    label: "Example",
    box: "rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30",
    iconClassName: "text-emerald-600 dark:text-emerald-400",
    labelClassName: "text-emerald-700 dark:text-emerald-400",
  },
  examInsight: {
    label: "Exam Insight",
    box: "rounded-xl border border-violet-200 bg-violet-50 p-4 dark:border-violet-900 dark:bg-violet-950/30",
    iconClassName: "text-violet-600 dark:text-violet-400",
    labelClassName: "text-violet-700 dark:text-violet-400",
  },
  analogy: {
    label: "Analogy",
    box: "rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30",
    iconClassName: "text-blue-600 dark:text-blue-400",
    labelClassName: "text-blue-700 dark:text-blue-400",
  },
  rule: {
    label: "Key Rule",
    box: "rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30",
    iconClassName: "text-amber-600 dark:text-amber-400",
    labelClassName: "text-amber-700 dark:text-amber-400",
  },
  memoryAid: {
    label: "Memory Aid",
    box: "rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/30",
    iconClassName: "text-sky-600 dark:text-sky-400",
    labelClassName: "text-sky-700 dark:text-sky-400",
  },
};

function PartIcon({ kind, className }: { kind: string; className?: string }) {
  if (kind === "definition") return <FileText className={cn("h-5 w-5 shrink-0", className)} />;
  if (kind === "plainLanguage") return <MessageCircle className={cn("h-5 w-5 shrink-0", className)} />;
  if (kind === "examInsight") return <FileBarChart className={cn("h-5 w-5 shrink-0", className)} />;
  if (kind === "analogy") return <Lightbulb className={cn("h-5 w-5 shrink-0", className)} />;
  if (kind === "rule") return <Scale className={cn("h-5 w-5 shrink-0", className)} />;
  if (kind === "memoryAid") return <Brain className={cn("h-5 w-5 shrink-0", className)} />;
  return <NotebookPen className={cn("h-5 w-5 shrink-0", className)} />;
}

function PartBody({ part }: { part: ConceptPart }) {
  return (
    <>
      {part.text ? <RichText text={part.text} /> : null}
      {(part.blocks?.length ?? 0) > 0 ? (
        <ContentBlocks blocks={part.blocks!} className={part.text ? "mt-3" : undefined} />
      ) : null}
    </>
  );
}

function ConceptPartView({ part }: { part: ConceptPart }) {
  if (part.kind === "body") {
    return (
      <div>
        {part.title ? <h4 className="mb-2 text-sm font-semibold text-foreground">{part.title}</h4> : null}
        <PartBody part={part} />
      </div>
    );
  }
  const style = PART_STYLES[part.kind] ?? PART_STYLES.example;
  return (
    <div className={cn("flex gap-3", style.box)}>
      <PartIcon kind={part.kind} className={style.iconClassName} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs font-semibold uppercase tracking-wide", style.labelClassName)}>
          {part.title ?? style.label}
        </p>
        <div className="mt-1">
          <PartBody part={part} />
        </div>
      </div>
    </div>
  );
}

/** Concept Explanation can repeat — a topic sometimes covers more than one distinct concept,
 *  each getting its own full Definition/Plain Language/Analogy/Body/Exam Insight set. A single
 *  section renders without its own sub-heading (the top-level "Concept Explanation" header is
 *  enough); once there's more than one, each gets a divider and its own title so they read as
 *  distinct sub-topics rather than blurring together. Supports both the imported `parts` model
 *  and the legacy definition/body fields. */
export function ConceptExplanationSection({ sections, isArabic, fallbackTitle, number }: ConceptExplanationSectionProps) {
  return (
    <div>
      <SectionHeader icon={BookOpen} label="Concept Explanation" number={number} iconClassName="text-primary" chipClassName="bg-primary/10" />
      <div className="space-y-6">
        {sections.map((section, i) => {
          const title = (isArabic && section.titleAr ? section.titleAr : section.title) || (sections.length > 1 ? fallbackTitle : undefined);
          const definition = isArabic && section.definitionAr ? section.definitionAr : section.definition;
          const plainLanguage = isArabic && section.plainLanguageAr ? section.plainLanguageAr : section.plainLanguage;
          const analogy = isArabic && section.analogyAr ? section.analogyAr : section.analogy;
          const body = isArabic && section.bodyAr ? section.bodyAr : section.body;
          const examInsight = isArabic && section.examInsightAr ? section.examInsightAr : section.examInsight;
          const parts = section.parts ?? [];

          return (
            <div key={section.id} className={i > 0 ? "border-t pt-6" : undefined}>
              {sections.length > 1 && title && <h3 className="mb-3 text-base font-semibold">{title}</h3>}

              {parts.length > 0 ? (
                <div className="space-y-4">
                  {parts.map((part) => (
                    <ConceptPartView key={part.id} part={part} />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {definition && (
                    <div className="flex gap-3 rounded-xl border bg-muted/40 p-4">
                      <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Definition</p>
                        <div className="mt-1"><RichText text={definition} /></div>
                      </div>
                    </div>
                  )}

                  {plainLanguage && (
                    <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                      <MessageCircle className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          In Plain Language
                        </p>
                        <div className="mt-1"><RichText text={plainLanguage} /></div>
                      </div>
                    </div>
                  )}

                  {analogy && (
                    <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                      <Lightbulb className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">Analogy</p>
                        <div className="mt-1"><RichText text={analogy} /></div>
                      </div>
                    </div>
                  )}

                  {body && (
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
                    </div>
                  )}

                  {examInsight && (
                    <div className="flex gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 dark:border-violet-900 dark:bg-violet-950/30">
                      <FileBarChart className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-400">
                          Exam Insight
                        </p>
                        <div className="mt-1"><RichText text={examInsight} /></div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {section.simulator ? <div className="mt-4"><ConceptSimulator spec={section.simulator} /></div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
