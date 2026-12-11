import { ListOrdered } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { ContentBlocks } from "@/components/study/content-blocks";
import type { FinalSummary } from "@/types/topic-content";

export function FinalSummarySection({ summary, number }: { summary: FinalSummary; number?: number }) {
  const blocks = summary.blocks ?? [];
  if (blocks.length === 0) return null;
  return (
    <div>
      <SectionHeader
        icon={ListOrdered}
        label="Final Summary"
        number={number}
        iconClassName="text-amber-600 dark:text-amber-400"
        chipClassName="bg-amber-100 dark:bg-amber-950/40"
      />
      <div className="rounded-xl border bg-card p-4">
        <ContentBlocks blocks={blocks} />
      </div>
    </div>
  );
}
