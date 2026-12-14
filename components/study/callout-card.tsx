import type { LucideIcon } from "lucide-react";
import { RichText } from "@/components/study/content-blocks";

/**
 * One typed callout card (exam insight / trap / correction / phrasing), tinted to match
 * the concept-section card taxonomy. Shared by the worked-example, fail-point,
 * common-mistake, and exam-strategy sections so every info type looks the same.
 */
export function CalloutCard({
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
  text?: string;
}) {
  return (
    <div className={`flex gap-2 rounded-lg border p-3 ${boxClassName}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClassName}`} />
      <div className="min-w-0">
        <p className={`text-xs font-semibold uppercase tracking-wide ${labelClassName}`}>{label}</p>
        {text?.trim() ? <div className="mt-0.5 text-sm"><RichText text={text} /></div> : null}
      </div>
    </div>
  );
}

export const CALLOUT_STYLES = {
  examInsight: {
    boxClassName: "border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30",
    iconClassName: "text-violet-600 dark:text-violet-400",
    labelClassName: "text-violet-700 dark:text-violet-400",
  },
  examTrap: {
    boxClassName: "border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30",
    iconClassName: "text-rose-600 dark:text-rose-400",
    labelClassName: "text-rose-700 dark:text-rose-400",
  },
  example: {
    boxClassName: "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30",
    iconClassName: "text-emerald-600 dark:text-emerald-400",
    labelClassName: "text-emerald-700 dark:text-emerald-400",
  },
  examTip: {
    boxClassName: "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30",
    iconClassName: "text-amber-600 dark:text-amber-400",
    labelClassName: "text-amber-700 dark:text-amber-400",
  },
} as const;
