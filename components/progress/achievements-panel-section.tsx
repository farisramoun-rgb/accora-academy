import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { Award, Sparkles } from "lucide-react";
import type { AchievementsPanel } from "@/services/achievements-panel.service";

export function AchievementsPanelSection({ panel }: { panel: AchievementsPanel | null }) {
  if (!panel) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="h-4 w-4" />
            Achievements &amp; Milestones
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Award className="h-8 w-8 text-muted-foreground" />}
            title="No achievements yet"
            description="Choose a certification in Settings > Billing to start earning badges."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Achievements &amp; Milestones</h2>
        <p className="text-sm text-muted-foreground">Track your progress through achievements.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Completed Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          {panel.completed.length === 0 ? (
            <p className="text-sm text-muted-foreground">No achievements unlocked yet — keep studying!</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {panel.completed.map((a) => (
                <div key={a.type} className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
                  <span className="text-xl leading-none">{a.icon}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Locked Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          {panel.locked.length === 0 ? (
            <p className="text-sm text-muted-foreground">You've unlocked everything — nice work!</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {panel.locked.map((a) => (
                <div key={a.type} className="flex items-center gap-3 rounded-lg border border-dashed p-3 opacity-75">
                  <span className="text-xl leading-none grayscale">{a.icon}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.description}</p>
                    {a.progressLabel && <p className="text-xs text-primary">{a.progressLabel}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Next Milestones
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {panel.milestones.map((m) => {
            const pct = m.target > 0 ? Math.min(100, Math.round((m.current / m.target) * 100)) : 0;
            return (
              <div key={m.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{m.label}</span>
                  <span className="text-muted-foreground">
                    {m.current.toLocaleString()} / {m.target.toLocaleString()} {m.unit}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span>Pass first mock</span>
              <span className="text-muted-foreground">
                {panel.mockPassMilestone.bestScore !== null
                  ? `Best: ${panel.mockPassMilestone.bestScore}% (need ${panel.mockPassMilestone.passingScore}%)`
                  : "No mock exams yet"}
                {panel.mockPassMilestone.almost && (
                  <span className="ml-1 font-medium text-primary">almost!</span>
                )}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted">
              <div
                className={cn("h-2 rounded-full", panel.mockPassMilestone.almost ? "bg-orange-500" : "bg-primary")}
                style={{
                  width: `${panel.mockPassMilestone.bestScore !== null ? Math.min(100, Math.round((panel.mockPassMilestone.bestScore / panel.mockPassMilestone.passingScore) * 100)) : 0}%`,
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
