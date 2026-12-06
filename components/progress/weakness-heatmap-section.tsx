import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { Flame, TrendingUp, TrendingDown, Minus, Sparkles } from "lucide-react";
import type { ChapterMastery, MasteryBand, MasteryIcon, Trend } from "@/services/topic-mastery.service";

const BAND_STYLES: Record<MasteryBand, { bar: string; label: string }> = {
  mastered: { bar: "bg-emerald-700", label: "Mastered" },
  comfortable: { bar: "bg-emerald-400", label: "Comfortable" },
  needsReview: { bar: "bg-yellow-500", label: "Needs review" },
  weak: { bar: "bg-orange-500", label: "Weak" },
  critical: { bar: "bg-red-500", label: "Critical" },
  notStarted: { bar: "bg-muted", label: "Not started" },
};

const ICON_MAP: Record<MasteryIcon, string> = {
  ready: "✅",
  review: "⚠️",
  weak: "❌",
  locked: "🔒",
};

const TREND_ICON: Record<Trend, typeof TrendingUp> = {
  up: TrendingUp,
  down: TrendingDown,
  stable: Minus,
};

const LEGEND: { band: MasteryBand; range: string }[] = [
  { band: "mastered", range: "90–100%" },
  { band: "comfortable", range: "70–89%" },
  { band: "needsReview", range: "50–69%" },
  { band: "weak", range: "30–49%" },
  { band: "critical", range: "0–29%" },
  { band: "notStarted", range: "Not studied" },
];

export function WeaknessHeatmapSection({ chapters }: { chapters: ChapterMastery[] | null }) {
  if (!chapters) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weakness Heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Flame className="h-8 w-8 text-muted-foreground" />}
            title="No heatmap data yet"
            description="Choose a certification in Settings > Billing to start tracking topic mastery."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Weakness Heatmap</h2>
        <p className="text-sm text-muted-foreground">
          Mastery per topic — the most powerful tool for focused studying.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {LEGEND.map((l) => (
          <span key={l.band} className="flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-sm", BAND_STYLES[l.band].bar)} />
            {BAND_STYLES[l.band].label} ({l.range})
          </span>
        ))}
      </div>

      <div className="space-y-6">
        {chapters.map((chapter, chapterIndex) => (
          <Card key={chapter.chapterId}>
            <CardHeader>
              <CardTitle className="text-sm">
                Chapter {chapterIndex + 1}: {chapter.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {chapter.topics.map((topic) => {
                const style = BAND_STYLES[topic.band];
                const TrendIcon = topic.trend ? TREND_ICON[topic.trend] : null;
                const notStarted = topic.band === "notStarted";

                return (
                  <div key={topic.topicId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="text-muted-foreground">
                          {chapterIndex + 1}.{topic.order}
                        </span>
                        <span className="truncate">{topic.title}</span>
                        {topic.aiFlagged && (
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                            <Sparkles className="h-3 w-3" />
                            AI flags this
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-medium">
                        {notStarted ? "0%" : `${topic.masteryScore}%`}
                        <span>{ICON_MAP[topic.icon]}</span>
                        {TrendIcon && <TrendIcon className="h-3.5 w-3.5 text-muted-foreground" />}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted">
                      {!notStarted && (
                        <div className={cn("h-2 rounded-full", style.bar)} style={{ width: `${topic.masteryScore}%` }} />
                      )}
                    </div>
                    {notStarted ? (
                      <p className="text-xs text-muted-foreground">Not studied yet</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {topic.problemsAttempted} problem{topic.problemsAttempted === 1 ? "" : "s"} attempted ·{" "}
                        {topic.accuracyRate}% accuracy · reviewed {topic.timesReviewed}x
                        {topic.lastStudied && ` · last studied ${new Date(topic.lastStudied).toLocaleDateString()}`}
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
