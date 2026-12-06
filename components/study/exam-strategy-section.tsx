import { Compass, ArrowRight, TriangleAlert, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionHeader } from "@/components/study/section-header";
import type { ExamStrategy } from "@/types/topic-content";

const FREQUENCY_LABEL: Record<string, string> = {
  LOW: "Low frequency on the exam",
  MEDIUM: "Medium frequency on the exam",
  HIGH: "High frequency on the exam",
};

export function ExamStrategySection({ strategy, number }: { strategy: ExamStrategy; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={Compass}
        label="Exam Strategy & Tips"
        number={number}
        iconClassName="text-violet-600 dark:text-violet-400"
        chipClassName="bg-violet-100 dark:bg-violet-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {strategy.frequency && <Badge variant="secondary">{FREQUENCY_LABEL[strategy.frequency]}</Badge>}

        {strategy.triggers.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {strategy.triggers.map((t) => (
              <div key={t.id} className="rounded-lg border bg-violet-50/50 p-3 text-sm dark:bg-violet-950/20">
                <p className="text-muted-foreground">
                  If you see <span className="text-foreground">{t.trigger}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-violet-700 dark:text-violet-400">
                  <ArrowRight className="h-3.5 w-3.5" />
                  {t.action}
                </p>
              </div>
            ))}
          </div>
        )}

        {strategy.trap && (
          <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" />
            <p className="text-foreground/90">{strategy.trap}</p>
          </div>
        )}

        {strategy.shortcut && (
          <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
            <Zap className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-foreground/90">{strategy.shortcut}</p>
          </div>
        )}
      </div>
    </div>
  );
}
