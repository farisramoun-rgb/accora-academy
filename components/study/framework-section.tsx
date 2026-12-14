import { Sparkles } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { ContentBlocks, RichText } from "@/components/study/content-blocks";
import type { Framework } from "@/types/topic-content";
import { contentBlockHasContent, frameworkHasContent } from "@/types/topic-content";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function FrameworkSection({ framework, number }: { framework: Framework; number?: number }) {
  if (!frameworkHasContent(framework)) return null;
  const blocks = (framework.blocks ?? []).filter((block) => contentBlockHasContent(block) || block.title?.trim());
  return (
    <div>
      <SectionHeader
        icon={Sparkles}
        label="Logic / Framework"
        number={number}
        iconClassName="text-amber-600 dark:text-amber-400"
        chipClassName="bg-amber-100 dark:bg-amber-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {framework.mnemonic && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-center dark:border-amber-900 dark:bg-amber-950/30">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">Mnemonic</p>
            <p className="mt-1 text-xl font-bold tracking-wide">{framework.mnemonic}</p>
            {framework.mnemonicMeaning && (
              <p className="mt-1 text-sm text-muted-foreground">{framework.mnemonicMeaning}</p>
            )}
          </div>
        )}

        {blocks.length > 0 ? (
          <ContentBlocks blocks={blocks} />
        ) : (
          <>
            {(framework.steps?.length ?? 0) > 0 && (
              <ol className="space-y-2">
                {framework.steps!.map((step, i) => (
                  <li key={step.id} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                      {i + 1}
                    </span>
                    <div className="min-w-0"><RichText text={step.text} /></div>
                  </li>
                ))}
              </ol>
            )}

            {framework.notes && (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{framework.notes}</ReactMarkdown>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
