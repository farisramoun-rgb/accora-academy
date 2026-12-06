import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActivityCalendar } from "@/components/progress/activity-calendar";
import { Clock, Trophy, Zap, ListChecks, Timer } from "lucide-react";
import type { ActivityMetrics } from "@/services/activity.service";

function MiniStat({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border p-3">
      <Icon className="h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function ActivitySection({
  activity,
  longestStreak,
}: {
  activity: ActivityMetrics;
  longestStreak: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Activity Calendar</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActivityCalendar days={activity.heatmap} />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <MiniStat icon={Clock} label="Avg/day this week" value={`${activity.avgDailyMinutesThisWeek} min`} />
          <MiniStat icon={Clock} label="Avg/day this month" value={`${activity.avgDailyMinutesThisMonth} min`} />
          <MiniStat
            icon={Zap}
            label="Most productive day"
            value={activity.mostProductiveDay ? `You study best on ${activity.mostProductiveDay}s` : "Not enough data"}
          />
          <MiniStat icon={Trophy} label="Longest streak" value={`${longestStreak} days`} />
          <MiniStat icon={ListChecks} label="Total sessions" value={String(activity.totalSessions)} />
          <MiniStat icon={Timer} label="Avg session length" value={`${activity.avgSessionLengthMinutes} min`} />
        </div>
      </CardContent>
    </Card>
  );
}
