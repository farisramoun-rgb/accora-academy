import {
  AlertTriangle,
  BookOpen,
  Brain,
  FileBarChart,
  FileText,
  Layers,
  Lightbulb,
  List,
  MessageCircle,
  NotebookPen,
  PenLine,
  Scale,
  Sigma,
  Sparkles,
} from "lucide-react";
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

/**
 * One colour per study block, mirroring the CMA concept cards: definition is neutral,
 * plain language/example are green-family, exam insight is violet, tips/traps/rules are
 * warm warnings, concept cards are blue and bullet lists are cyan. Every tint has a
 * dark-mode counterpart so the palette reads the same under the dark themes.
 */
const PART_STYLES: Record<string, { label: string; box: string; iconClassName: string; labelClassName: string }> = {
  definition: {
    label: "Definition",
    box: "rounded-xl border bg-muted/40 p-4 shadow-sm",
    iconClassName: "text-muted-foreground",
    labelClassName: "text-muted-foreground",
  },
  plainLanguage: {
    label: "In Plain Language",
    box: "rounded-xl border border-teal-200 bg-teal-50 p-4 shadow-sm dark:border-teal-900 dark:bg-teal-950/30",
    iconClassName: "text-teal-600 dark:text-teal-400",
    labelClassName: "text-teal-700 dark:text-teal-400",
  },
  example: {
    label: "Example",
    box: "rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/30",
    iconClassName: "text-emerald-600 dark:text-emerald-400",
    labelClassName: "text-emerald-700 dark:text-emerald-400",
  },
  examInsight: {
    label: "Exam Insight",
    box: "rounded-xl border border-violet-200 bg-violet-50 p-4 shadow-sm dark:border-violet-900 dark:bg-violet-950/30",
    iconClassName: "text-violet-600 dark:text-violet-400",
    labelClassName: "text-violet-700 dark:text-violet-400",
  },
  examTip: {
    label: "Exam Tip",
    box: "rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm dark:border-amber-900 dark:bg-amber-950/30",
    iconClassName: "text-amber-600 dark:text-amber-400",
    labelClassName: "text-amber-700 dark:text-amber-400",
  },
  examTrap: {
    label: "Exam Trap",
    box: "rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm dark:border-rose-900 dark:bg-rose-950/30",
    iconClassName: "text-rose-600 dark:text-rose-400",
    labelClassName: "text-rose-700 dark:text-rose-400",
  },
  analogy: {
    label: "Analogy",
    box: "rounded-xl border border-fuchsia-200 bg-fuchsia-50 p-4 shadow-sm dark:border-fuchsia-900 dark:bg-fuchsia-950/30",
    iconClassName: "text-fuchsia-600 dark:text-fuchsia-400",
    labelClassName: "text-fuchsia-700 dark:text-fuchsia-400",
  },
  rule: {
    label: "Key Rule",
    box: "rounded-xl border border-orange-200 bg-orange-50 p-4 shadow-sm dark:border-orange-900 dark:bg-orange-950/30",
    iconClassName: "text-orange-600 dark:text-orange-400",
    labelClassName: "text-orange-700 dark:text-orange-400",
  },
  memoryAid: {
    label: "Memory Aid",
    box: "rounded-xl border border-sky-200 bg-sky-50 p-4 shadow-sm dark:border-sky-900 dark:bg-sky-950/30",
    iconClassName: "text-sky-600 dark:text-sky-400",
    labelClassName: "text-sky-700 dark:text-sky-400",
  },
  formula: {
    label: "Formula",
    box: "rounded-xl border border-indigo-200 bg-indigo-50 p-4 shadow-sm dark:border-indigo-900 dark:bg-indigo-950/30",
    iconClassName: "text-indigo-600 dark:text-indigo-400",
    labelClassName: "text-indigo-700 dark:text-indigo-400",
  },
  concept: {
    label: "Concept",
    box: "rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-sm dark:border-blue-900 dark:bg-blue-950/30",
    iconClassName: "text-blue-600 dark:text-blue-400",
    labelClassName: "text-blue-700 dark:text-blue-400",
  },
  bullets: {
    label: "Key Points",
    box: "rounded-xl border border-cyan-200 bg-cyan-50 p-4 shadow-sm dark:border-cyan-900 dark:bg-cyan-950/30",
    iconClassName: "text-cyan-600 dark:text-cyan-400",
    labelClassName: "text-cyan-700 dark:text-cyan-400",
  },
};

function PartIcon({ kind, className }: { kind: string; className?: string }) {
  const shared = cn("h-5 w-5 shrink-0", className);
  if (kind === "definition") return <FileText className={shared} />;
  if (kind === "plainLanguage") return <MessageCircle className={shared} />;
  if (kind === "example") return <PenLine className={shared} />;
  if (kind === "examInsight") return <FileBarChart className={shared} />;
  if (kind === "examTip") return <Sparkles className={shared} />;
  if (kind === "examTrap") return <AlertTriangle className={shared} />;
  if (kind === "analogy") return <Lightbulb className={shared} />;
  if (kind === "rule") return <Scale className={shared} />;
  if (kind === "memoryAid") return <Brain className={shared} />;
  if (kind === "formula") return <Sigma className={shared} />;
  if (kind === "concept") return <Layers className={shared} />;
  if (kind === "bullets") return <List className={shared} />;
  return <NotebookPen className={shared} />;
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
