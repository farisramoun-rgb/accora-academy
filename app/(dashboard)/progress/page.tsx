"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { HeroDashboard } from "@/components/progress/hero-dashboard";
import { ExamReadinessSection } from "@/components/progress/exam-readiness-section";
import { WeaknessHeatmapSection } from "@/components/progress/weakness-heatmap-section";
import { TodaysPlanCard } from "@/components/progress/todays-plan-card";
import { ActivitySection } from "@/components/progress/activity-section";
import { ProblemStatsSection } from "@/components/progress/problem-stats-section";
import { MockExamHistorySection } from "@/components/progress/mock-exam-history-section";
import { AIInsightsSection } from "@/components/progress/ai-insights-section";
import { AchievementsPanelSection } from "@/components/progress/achievements-panel-section";
import { Statistics } from "@/components/progress/statistics";
import { WeakTopics } from "@/components/progress/weak-topics";
import { Loading } from "@/components/shared/loading";
import type { UserStats } from "@/types/user";
import type { ReadinessMetrics } from "@/services/progress.service";
import type { ExamReadiness } from "@/services/exam-readiness.service";
import type { ChapterMastery } from "@/services/topic-mastery.service";
import type { ActivityMetrics } from "@/services/activity.service";
import type { TodaysPlan } from "@/services/study-plan.service";
import type { ProblemStats } from "@/services/problem-stats.service";
import type { MockExamHistory } from "@/services/mock-exam-history.service";
import type { AIInsightsPanel } from "@/services/ai-insights.service";
import type { AchievementsPanel } from "@/services/achievements-panel.service";

export default function ProgressPage() {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [readiness, setReadiness] = useState<ReadinessMetrics | null>(null);
  const [examReadiness, setExamReadiness] = useState<ExamReadiness | null>(null);
  const [masteryHeatmap, setMasteryHeatmap] = useState<ChapterMastery[] | null>(null);
  const [activity, setActivity] = useState<ActivityMetrics | null>(null);
  const [todaysPlan, setTodaysPlan] = useState<TodaysPlan | null>(null);
  const [problemStats, setProblemStats] = useState<ProblemStats | null>(null);
  const [mockExamHistory, setMockExamHistory] = useState<MockExamHistory | null>(null);
  const [aiInsights, setAiInsights] = useState<AIInsightsPanel | null>(null);
  const [achievementsPanel, setAchievementsPanel] = useState<AchievementsPanel | null>(null);
  const [entitlement, setEntitlement] = useState<{ topicBreakdown: boolean; passProbability: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/progress");
        const data = await res.json();
        setStats(data.stats);
        setReadiness(data.readiness);
        setExamReadiness(data.examReadiness);
        setMasteryHeatmap(data.masteryHeatmap);
        setActivity(data.activity);
        setTodaysPlan(data.todaysPlan);
        setProblemStats(data.problemStats);
        setMockExamHistory(data.mockExamHistory);
        setAiInsights(data.aiInsights);
        setAchievementsPanel(data.achievementsPanel);
        setEntitlement(data.entitlement);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress"
        description="Track your study progress and achievements."
      />

      {stats && readiness && <HeroDashboard stats={stats} readiness={readiness} />}

      <ExamReadinessSection readiness={examReadiness} />

      {entitlement && !entitlement.topicBreakdown ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weakness Heatmap</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              <Lock className="h-4 w-4 shrink-0" />
              Chapter-by-chapter topic mastery requires the Pro plan or higher.
            </div>
          </CardContent>
        </Card>
      ) : (
        <WeaknessHeatmapSection chapters={masteryHeatmap} />
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">Study Plan &amp; Activity</h2>
        <div className="space-y-4">
          <TodaysPlanCard plan={todaysPlan} />
          {activity && <ActivitySection activity={activity} longestStreak={stats?.longestStreak ?? 0} />}
        </div>
      </div>

      <ProblemStatsSection stats={problemStats} />

      <MockExamHistorySection history={mockExamHistory} canSeePassProbability={entitlement?.passProbability ?? true} />

      <AIInsightsSection panel={aiInsights} />

      <AchievementsPanelSection panel={achievementsPanel} />

      {stats && <Statistics stats={stats} />}

      <WeakTopics
        topics={(problemStats?.weakestTopics ?? []).map((t) => ({
          name: t.title,
          score: t.accuracy,
          category: t.category,
        }))}
      />
    </div>
  );
}
