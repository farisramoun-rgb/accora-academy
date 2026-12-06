import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, ListChecks, Percent, Clock, Flag, Zap, AlertTriangle } from "lucide-react";
import type { ProblemStats } from "@/services/problem-stats.service";

function accuracyColor(pct: number): string {
  if (pct >= 85) return "bg-emerald-500";
  if (pct >= 70) return "bg-yellow-500";
  if (pct >= 50) return "bg-orange-500";
  return "bg-red-500";
}

function MetricTile({
  icon: Icon,
  label,
  value,
  sublabel,
}: {
  icon: typeof Percent;
  label: string;
  value: string;
  sublabel?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <p className="mt-1 text-2xl font-bold leading-tight">{value}</p>
        {sublabel && <p className="text-xs text-muted-foreground">{sublabel}</p>}
      </CardContent>
    </Card>
  );
}

function AccuracyBar({ label, accuracy, note }: { label: string; accuracy: number; note?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="truncate">
          {label}
          {note && <span className="ml-2 text-xs text-primary">{note}</span>}
        </span>
        <span className="shrink-0 font-medium">{accuracy}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted">
        <div className={cn("h-2 rounded-full", accuracyColor(accuracy))} style={{ width: `${accuracy}%` }} />
      </div>
    </div>
  );
}

export function ProblemStatsSection({ stats }: { stats: ProblemStats | null }) {
  if (!stats) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Practice &amp; Problem Stats</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<ListChecks className="h-8 w-8 text-muted-foreground" />}
            title="No problem stats yet"
            description="Choose a certification in Settings > Billing to start tracking your practice performance."
          />
        </CardContent>
      </Card>
    );
  }

  const weeklyGoalPercent = Math.min(100, Math.round((stats.problemsThisWeek / stats.weeklyProblemGoal) * 100));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Practice &amp; Problem Stats</h2>
        <p className="text-sm text-muted-foreground">Deep dive into your problem-solving performance.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricTile
          icon={Percent}
          label="Overall Accuracy"
          value={`${stats.overallAccuracy}%`}
          sublabel={
            stats.accuracyTrendVsLastMonth !== null
              ? `${stats.accuracyTrendVsLastMonth >= 0 ? "↑" : "↓"} ${Math.abs(stats.accuracyTrendVsLastMonth)}pt vs last month`
              : "No data from last month yet"
          }
        />
        <MetricTile
          icon={ListChecks}
          label="Problems This Week"
          value={String(stats.problemsThisWeek)}
          sublabel={`Goal: ${stats.problemsThisWeek}/${stats.weeklyProblemGoal} (${weeklyGoalPercent}%)`}
        />
        <MetricTile icon={Percent} label="Accuracy This Week" value={`${stats.accuracyThisWeek}%`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">By Difficulty</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stats.byDifficulty.map((d) => (
            <AccuracyBar
              key={d.difficulty}
              label={`${d.difficulty[0]}${d.difficulty.slice(1).toLowerCase()} problems (${d.count})`}
              accuracy={d.accuracy}
            />
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By Topic — Weakest</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.weakestTopics.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not enough practice data yet.</p>
            ) : (
              stats.weakestTopics.map((t, i) => (
                <AccuracyBar
                  key={t.topicId}
                  label={t.title}
                  accuracy={t.accuracy}
                  note={i === 0 ? "← Do these first" : undefined}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">By Topic — Strongest</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.strongestTopics.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not enough practice data yet.</p>
            ) : (
              stats.strongestTopics.map((t) => <AccuracyBar key={t.topicId} label={t.title} accuracy={t.accuracy} />)
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricTile
          icon={Clock}
          label="Avg Time / Problem"
          value={stats.avgTimePerProblemSeconds !== null ? `${stats.avgTimePerProblemSeconds}s` : "N/A"}
          sublabel={
            stats.benchmarkSecondsPerProblem !== null
              ? `Benchmark: ${stats.benchmarkSecondsPerProblem}s`
              : stats.avgTimePerProblemSeconds !== null
                ? "No benchmark yet"
                : "Take a timed exam to see this"
          }
        />
        <MetricTile
          icon={AlertTriangle}
          label="Most Missed Type"
          value={
            stats.mostMissedProblemType
              ? stats.mostMissedProblemType.type === "CONCEPTUAL"
                ? "Conceptual"
                : "Calculation"
              : "N/A"
          }
          sublabel={
            stats.mostMissedProblemType
              ? `${stats.mostMissedProblemType.missRate}% miss rate`
              : "Not enough classified data"
          }
        />
        <MetricTile
          icon={stats.improvementRateWeekOverWeek !== null && stats.improvementRateWeekOverWeek < 0 ? TrendingDown : TrendingUp}
          label="Improvement Rate"
          value={
            stats.improvementRateWeekOverWeek !== null
              ? `${stats.improvementRateWeekOverWeek >= 0 ? "+" : ""}${stats.improvementRateWeekOverWeek}pt`
              : "N/A"
          }
          sublabel="Week over week"
        />
        <MetricTile icon={Flag} label="Flagged for Review" value={String(stats.flaggedForReviewCount)} />
        <MetricTile icon={Zap} label="Best Correct Streak" value={String(stats.longestCorrectStreak)} />
      </div>
    </div>
  );
}
