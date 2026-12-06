import { Card, CardContent } from "@/components/ui/card";
import { ProgressRing } from "@/components/study/progress-ring";
import { cn } from "@/lib/utils";
import { Flame, Target, BookOpen, ListChecks, Percent, Clock, CalendarClock } from "lucide-react";
import type { UserStats } from "@/types/user";
import type { ReadinessMetrics } from "@/services/progress.service";

const BAND_STYLES: Record<ReadinessMetrics["readinessBand"], { ring: string; text: string; label: string }> = {
  red: { ring: "stroke-red-500", text: "text-red-600", label: "Keep going — you've got this" },
  orange: { ring: "stroke-orange-500", text: "text-orange-600", label: "On track — stay consistent" },
  green: { ring: "stroke-emerald-500", text: "text-emerald-600", label: "Exam ready — great work" },
};

interface HeroDashboardProps {
  stats: UserStats;
  readiness: ReadinessMetrics;
}

function StatTile({
  icon: Icon,
  label,
  value,
  sublabel,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="rounded-lg bg-primary/10 p-2">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xl font-bold leading-tight">{value}</p>
          <p className="truncate text-xs text-muted-foreground">{label}</p>
          {sublabel && <p className="truncate text-xs text-muted-foreground">{sublabel}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function HeroDashboard({ stats, readiness }: HeroDashboardProps) {
  const band = BAND_STYLES[readiness.readinessBand];
  const studyHoursAllTime = Math.round(stats.totalStudyTime);
  const studyHoursThisMonth = Math.round((readiness.studyTimeThisMonthMinutes / 60) * 10) / 10;

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-2 p-6 text-center">
          <ProgressRing percent={readiness.readinessScore} size={140} strokeWidth={10} ringColorClassName={band.ring}>
            <div>
              <p className="text-3xl font-bold">{readiness.readinessScore}</p>
              <p className="text-xs text-muted-foreground">/ 100</p>
            </div>
          </ProgressRing>
          <p className="mt-2 text-sm font-semibold">Overall Readiness</p>
          <p className={cn("text-xs", band.text)}>{band.label}</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatTile icon={Flame} label="Study Streak" value={`${stats.currentStreak}d`} />
        <StatTile
          icon={Target}
          label="Daily Goal"
          value={`${readiness.dailyGoal.percent}%`}
          sublabel={`${readiness.dailyGoal.doneMinutes}/${readiness.dailyGoal.goalMinutes} min`}
        />
        <StatTile
          icon={BookOpen}
          label="Topics Completed"
          value={`${stats.topicsCompleted}/${stats.totalTopics}`}
        />
        <StatTile
          icon={ListChecks}
          label="Problems Attempted"
          value={String(readiness.problemsAttempted.total)}
          sublabel={`${readiness.problemsAttempted.thisWeek} this week`}
        />
        <StatTile icon={Percent} label="Answer Accuracy" value={`${readiness.accuracy}%`} />
        <StatTile
          icon={Clock}
          label="Hours Studied"
          value={`${studyHoursAllTime}h`}
          sublabel={`${studyHoursThisMonth}h this month`}
        />
        {readiness.examCountdown && (
          <StatTile
            icon={CalendarClock}
            label={readiness.examCountdown.certName ? `${readiness.examCountdown.certName} Exam` : "Exam Date"}
            value={readiness.examCountdown.daysLeft >= 0 ? `${readiness.examCountdown.daysLeft}d` : "Passed"}
          />
        )}
      </div>
    </div>
  );
}
