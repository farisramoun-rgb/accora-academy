import { UserX, X, Check, FileBarChart, type LucideIcon } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { RichText } from "@/components/study/content-blocks";
import type { FailurePoint } from "@/types/topic-content";

interface MostStudentsFailSectionProps {
  points: FailurePoint[];
  number?: number;
  isArabic?: boolean;
}

/** One typed callout card (exam insight / wrong phrasing / right phrasing), tinted to
 *  match the concept-section card taxonomy. */
function PhrasingCard({
  label,
  icon: Icon,
  boxClassName,
  iconClassName,
  labelClassName,
  text,
}: {
  label: string;
  icon: LucideIcon;
  boxClassName: string;
  iconClassName: string;
  labelClassName: string;
  text: string;
}) {
  return (
    <div className={`flex gap-2 rounded-lg border p-3 ${boxClassName}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClassName}`} />
      <div className="min-w-0">
        <p className={`text-xs font-semibold uppercase tracking-wide ${labelClassName}`}>{label}</p>
        <div className="mt-0.5 text-sm"><RichText text={text} /></div>
      </div>
    </div>
  );
}

export function MostStudentsFailSection({ points, number, isArabic }: MostStudentsFailSectionProps) {
  return (
    <div>
      <SectionHeader
        icon={UserX}
        label="Most Students Fail"
        number={number}
        iconClassName="text-red-600 dark:text-red-400"
        chipClassName="bg-red-100 dark:bg-red-950/40"
      />
      <div className="space-y-4">
        {points.map((p, index) => {
          const insight = (isArabic && p.insightAr) || p.insight;
          const wrong = (isArabic && p.wrongExampleAr) || p.wrongExample;
          const right = (isArabic && p.rightExampleAr) || p.rightExample;
          return (
            <div key={p.id} className="space-y-2">
              {insight && (
                <PhrasingCard
                  label={`Q${index + 1} · Exam Insight`}
                  icon={FileBarChart}
                  boxClassName="border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30"
                  iconClassName="text-violet-600 dark:text-violet-400"
                  labelClassName="text-violet-700 dark:text-violet-400"
                  text={insight}
                />
              )}
              {wrong && (
                <PhrasingCard
                  label="Wrong Phrasing"
                  icon={X}
                  boxClassName="border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30"
                  iconClassName="text-rose-600 dark:text-rose-400"
                  labelClassName="text-rose-700 dark:text-rose-400"
                  text={wrong}
                />
              )}
              {right && (
                <PhrasingCard
                  label="Right Phrasing"
                  icon={Check}
                  boxClassName="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30"
                  iconClassName="text-emerald-600 dark:text-emerald-400"
                  labelClassName="text-emerald-700 dark:text-emerald-400"
                  text={right}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
