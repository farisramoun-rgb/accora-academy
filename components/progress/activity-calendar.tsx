"use client";

import { cn } from "@/lib/utils";
import type { ActivityDay } from "@/services/activity.service";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function intensityClass(minutes: number): string {
  if (minutes === 0) return "bg-muted";
  if (minutes <= 15) return "bg-emerald-200 dark:bg-emerald-950";
  if (minutes <= 30) return "bg-emerald-300 dark:bg-emerald-800";
  if (minutes <= 60) return "bg-emerald-500 dark:bg-emerald-600";
  return "bg-emerald-700 dark:bg-emerald-400";
}

export function ActivityCalendar({ days }: { days: ActivityDay[] }) {
  if (days.length === 0) return null;

  const firstDate = new Date(days[0].date);
  const leadingBlanks = firstDate.getDay();
  const cells: (ActivityDay | null)[] = [...Array(leadingBlanks).fill(null), ...days];

  const weeks: (ActivityDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  const monthLabels = weeks.map((week) => {
    const firstRealDay = week.find((d) => d !== null);
    if (!firstRealDay) return null;
    const date = new Date(firstRealDay.date);
    return date.getDate() <= 7 ? MONTH_NAMES[date.getMonth()] : null;
  });

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1.5">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-1.5">
            <div className="h-4 text-xs leading-4 text-muted-foreground">{monthLabels[weekIndex] ?? ""}</div>
            {week.map((day, dayIndex) =>
              day ? (
                <div
                  key={dayIndex}
                  className={cn("h-4 w-4 rounded-sm", intensityClass(day.minutes))}
                  title={`${day.date}: ${day.minutes} min`}
                />
              ) : (
                <div key={dayIndex} className="h-4 w-4" />
              )
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        Less
        <span className={cn("h-4 w-4 rounded-sm", "bg-muted")} />
        <span className={cn("h-4 w-4 rounded-sm", "bg-emerald-200 dark:bg-emerald-950")} />
        <span className={cn("h-4 w-4 rounded-sm", "bg-emerald-300 dark:bg-emerald-800")} />
        <span className={cn("h-4 w-4 rounded-sm", "bg-emerald-500 dark:bg-emerald-600")} />
        <span className={cn("h-4 w-4 rounded-sm", "bg-emerald-700 dark:bg-emerald-400")} />
        More
      </div>
    </div>
  );
}
