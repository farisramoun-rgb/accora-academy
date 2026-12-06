import { cn } from "@/lib/utils";

interface WeekActivityDay {
  label: string;
  date: string;
  active: boolean;
  isToday: boolean;
}

interface WeekActivityStripProps {
  days: WeekActivityDay[];
  variant?: "light" | "default";
  onTodayClick?: () => void;
}

export function WeekActivityStrip({ days, variant = "default", onTodayClick }: WeekActivityStripProps) {
  const light = variant === "light";

  return (
    <div className="flex justify-between gap-1">
      {days.map((day) => {
        const circleClass = cn(
          "flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium",
          day.active
            ? light
              ? "bg-primary-foreground/90 text-primary"
              : "bg-primary text-primary-foreground"
            : light
              ? "bg-primary-foreground/20"
              : "bg-muted text-muted-foreground",
          day.isToday && !day.active && (light ? "ring-1 ring-primary-foreground/70" : "ring-1 ring-primary")
        );

        return (
          <div key={day.date} className="flex flex-col items-center gap-1">
            <span className={cn("text-[10px]", light ? "opacity-80" : "text-muted-foreground")}>{day.label}</span>
            {day.isToday && onTodayClick ? (
              <button
                type="button"
                onClick={onTodayClick}
                title="Check in for today"
                aria-label="Check in for today"
                className={cn(circleClass, "transition-transform hover:scale-110 active:scale-95 cursor-pointer")}
              >
                {new Date(day.date).getDate()}
              </button>
            ) : (
              <div className={circleClass}>{new Date(day.date).getDate()}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
