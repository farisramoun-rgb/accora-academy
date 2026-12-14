import { TriangleAlert, Check, Lightbulb } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { CalloutCard, CALLOUT_STYLES } from "@/components/study/callout-card";
import type { CommonMistake } from "@/types/topic-content";

export function CommonMistakesSection({ mistakes, number }: { mistakes: CommonMistake[]; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={TriangleAlert}
        label="Common Mistakes"
        number={number}
        iconClassName="text-orange-600 dark:text-orange-400"
        chipClassName="bg-orange-100 dark:bg-orange-950/40"
      />
      <div className="space-y-4">
        {mistakes.map((m) => (
          <div key={m.id} className="space-y-2">
            {m.mistake && (
              <CalloutCard label="Common Exam Trap" icon={TriangleAlert} {...CALLOUT_STYLES.examTrap} text={m.mistake} />
            )}
            {m.correction && (
              <CalloutCard label="Do This Instead" icon={Check} {...CALLOUT_STYLES.example} text={m.correction} />
            )}
            {m.why && (
              <CalloutCard label="Why It Matters" icon={Lightbulb} {...CALLOUT_STYLES.examTip} text={m.why} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
