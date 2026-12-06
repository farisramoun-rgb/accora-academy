import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatTileProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  tone?: "default" | "good" | "warning" | "critical";
}

const TONE_CLASS: Record<NonNullable<StatTileProps["tone"]>, string> = {
  default: "text-foreground",
  good: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  critical: "text-destructive",
};

export function StatTile({ label, value, icon: Icon, tone = "default" }: StatTileProps) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn("text-xl font-semibold", TONE_CLASS[tone])}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
