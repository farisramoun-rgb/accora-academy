import { TriangleAlert, Check, Lightbulb, type LucideIcon } from "lucide-react";
import { SectionHeader } from "@/components/study/section-header";
import { RichText } from "@/components/study/content-blocks";
import type { CommonMistake } from "@/types/topic-content";

/** One typed callout card (exam trap / correction / why it matters), tinted to match
 *  the concept-section card taxonomy. */
function MistakeCard({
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
              <MistakeCard
                label="Common Exam Trap"
                icon={TriangleAlert}
                boxClassName="border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30"
                iconClassName="text-rose-600 dark:text-rose-400"
                labelClassName="text-rose-700 dark:text-rose-400"
                text={m.mistake}
              />
            )}
            {m.correction && (
              <MistakeCard
                label="Do This Instead"
                icon={Check}
                boxClassName="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30"
                iconClassName="text-emerald-600 dark:text-emerald-400"
                labelClassName="text-emerald-700 dark:text-emerald-400"
                text={m.correction}
              />
            )}
            {m.why && (
              <MistakeCard
                label="Why It Matters"
                icon={Lightbulb}
                boxClassName="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
                iconClassName="text-amber-600 dark:text-amber-400"
                labelClassName="text-amber-700 dark:text-amber-400"
                text={m.why}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
