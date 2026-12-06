import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  icon: LucideIcon;
  label: string;
  number?: number;
  iconClassName?: string;
  chipClassName?: string;
}

/** A prominent section header — a colored icon chip + title + divider line — rather than a
 *  small text label, so each of a topic's content sections reads as a distinct block at a
 *  glance instead of blurring together. */
export function SectionHeader({ icon: Icon, label, number, iconClassName, chipClassName }: SectionHeaderProps) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", chipClassName)}>
        <Icon className={cn("h-4 w-4", iconClassName)} />
      </span>
      <h2 className="text-base font-semibold">
        {number !== undefined && <span className="text-muted-foreground">{number}. </span>}
        {label}
      </h2>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
