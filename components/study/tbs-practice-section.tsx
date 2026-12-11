import { ClipboardList } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { RichText } from "@/components/study/content-blocks";
import type { TbsPractice } from "@/types/topic-content";

export function TbsPracticeSection({ tbs, number }: { tbs: TbsPractice; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={ClipboardList}
        label="TBS Practice"
        number={number}
        iconClassName="text-rose-600 dark:text-rose-400"
        chipClassName="bg-rose-100 dark:bg-rose-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {tbs.prompt && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Prompt</p>
            <RichText text={tbs.prompt} />
          </div>
        )}
        {tbs.modelAnswer && (
          <div className="rounded-lg bg-muted/60 p-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Model Answer</p>
            <RichText text={tbs.modelAnswer} />
          </div>
        )}
      </div>
    </div>
  );
}
