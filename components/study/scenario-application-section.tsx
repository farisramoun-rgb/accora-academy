import { Building2, Lightbulb } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { ContentBlocks, RichText } from "@/components/study/content-blocks";
import type { ScenarioApplication } from "@/types/topic-content";

export function ScenarioApplicationSection({
  scenario,
  number,
}: {
  scenario: ScenarioApplication;
  number?: number;
}) {
  return (
    <div>
      <SectionHeader
        icon={Building2}
        label="Scenario-Based Application"
        number={number}
        iconClassName="text-sky-600 dark:text-sky-400"
        chipClassName="bg-sky-100 dark:bg-sky-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {scenario.scenario && (
          <p className="text-sm leading-7 text-foreground/90">
            <strong className="font-semibold text-foreground">Scenario: </strong>
            {scenario.scenario}
          </p>
        )}

        {(scenario.blocks?.length ?? 0) > 0 && <ContentBlocks blocks={scenario.blocks!} />}

        {scenario.insight && (
          <div className="flex gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
            <Lightbulb className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Key Insight
              </p>
              <div className="mt-0.5">
                <RichText text={scenario.insight} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
