import { UserX, X, Check, FileBarChart } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { CalloutCard, CALLOUT_STYLES } from "@/components/study/callout-card";
import type { FailurePoint } from "@/types/topic-content";

interface MostStudentsFailSectionProps {
  points: FailurePoint[];
  number?: number;
  isArabic?: boolean;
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
                <CalloutCard label={`Q${index + 1} · Exam Insight`} icon={FileBarChart} {...CALLOUT_STYLES.examInsight} text={insight} />
              )}
              {wrong && (
                <CalloutCard label="Wrong Phrasing" icon={X} {...CALLOUT_STYLES.examTrap} text={wrong} />
              )}
              {right && (
                <CalloutCard label="Right Phrasing" icon={Check} {...CALLOUT_STYLES.example} text={right} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
