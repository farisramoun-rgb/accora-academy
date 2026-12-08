"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/shared/loading";
import { FileText, PencilLine, Sparkles, History, Flag, TrendingUp, TrendingDown } from "lucide-react";
import { ProgressRing } from "@/components/study/progress-ring";
import { ExamTypeCard } from "@/components/exams/exam-type-card";
import { RecentExamsTable, type RecentAttemptRow } from "@/components/exams/recent-exams-table";
import { RecentActivityFeed } from "@/components/exams/recent-activity-feed";
import { ExamQuickActions } from "@/components/exams/exam-quick-actions";

interface ExamSummary {
  examsTaken: number;
  totalTimeMinutes: number;
  avgScore: number;
  highestScore: number;
  trend: number | null;
  typeCounts: Record<string, number>;
  recentAttempts: {
    id: string;
    examId: string;
    score: number;
    passed: boolean;
    timeTaken: number | null;
    completedAt: string;
    exam: { title: string };
  }[];
}

interface ActivityItem {
  type: "exam" | "study";
  title: string;
  subtitle: string;
  timestamp: string;
  href: string;
}

/** Shown if the summary request fails, so a transient API error degrades to empty stats instead
 *  of an infinite loading spinner. */
const EMPTY_SUMMARY: ExamSummary = {
  examsTaken: 0,
  totalTimeMinutes: 0,
  avgScore: 0,
  highestScore: 0,
  trend: null,
  typeCounts: { MOCK: 0, PRACTICE: 0, CUSTOM: 0 },
  recentAttempts: [],
};

export default function ExamsPage() {
  const [summaryData, setSummaryData] = useState<ExamSummary | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [weakTopicIds, setWeakTopicIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/exams/summary").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/dashboard/activity").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/study/overview").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([summaryData, activityData, overviewData]) => {
        if (summaryData) setSummaryData(summaryData);
        if (activityData) setActivity(activityData.data ?? []);
        if (overviewData) setWeakTopicIds((overviewData.weakAreas ?? []).map((w: { topicId: string }) => w.topicId));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  const summary = summaryData ?? EMPTY_SUMMARY;
  const failedAttempt = summary.recentAttempts.find((a) => !a.passed);
  const reviewHref = failedAttempt
    ? `/exams/${failedAttempt.examId}/results?attemptId=${failedAttempt.id}`
    : null;

  const attemptRows: RecentAttemptRow[] = summary.recentAttempts.map((a) => ({
    id: a.id,
    examId: a.examId,
    examTitle: a.exam.title,
    score: a.score,
    passed: a.passed,
    timeTaken: a.timeTaken,
    completedAt: a.completedAt,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Exams" description="Practice, simulate, and master your exam performance">
        <Button variant="outline" size="sm" asChild>
          <Link href="/exams/flagged">
            <Flag className="h-4 w-4" />
            Flagged
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/exams/history">
            <History className="h-4 w-4" />
            Problem History
          </Link>
        </Button>
      </PageHeader>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Choose Exam Type</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ExamTypeCard
            icon={FileText}
            iconClass="bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400"
            title="Mock Exams"
            description="Full-length simulated exams with real exam conditions."
            countLabel={`${summary.typeCounts.MOCK ?? 0} Taken`}
            href="/exams/templates?type=MOCK"
          />
          <ExamTypeCard
            icon={PencilLine}
            iconClass="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
            title="Practice Tests"
            description="Topic-wise or section-wise tests to improve weak areas."
            countLabel={`${summary.typeCounts.PRACTICE ?? 0} Taken`}
            href="/exams/templates?type=PRACTICE"
          />
          <ExamTypeCard
            icon={Sparkles}
            iconClass="bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-400"
            title="Custom Exam"
            description="Create your own exam based on topics and difficulty."
            countLabel="Create New"
            href="/exams/templates?type=CUSTOM"
          />
          <ExamTypeCard
            icon={History}
            iconClass="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
            title="Past Exams"
            description="Review your past attempts and performance."
            countLabel={`${summary.examsTaken} Attempts`}
            href="#recent-exams"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-6 pt-4">
              <ProgressRing percent={summary.avgScore} size={100} strokeWidth={8}>
                <div className="text-center">
                  <p className="text-2xl font-bold">{summary.avgScore}%</p>
                </div>
              </ProgressRing>
              <div>
                <p className="font-semibold">Average Score</p>
                {summary.trend !== null && (
                  <p className={summary.trend >= 0 ? "flex items-center gap-1 text-sm text-emerald-600" : "flex items-center gap-1 text-sm text-destructive"}>
                    {summary.trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {summary.trend >= 0 ? "+" : ""}
                    {summary.trend}% recent trend
                  </p>
                )}
              </div>

              <div className="ml-auto grid grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-muted-foreground">Exams Taken</p>
                  <p className="text-lg font-semibold">{summary.examsTaken}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Total Time</p>
                  <p className="text-lg font-semibold">
                    {Math.floor(summary.totalTimeMinutes / 60)}h {summary.totalTimeMinutes % 60}m
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Avg. Accuracy</p>
                  <p className="text-lg font-semibold">{summary.avgScore}%</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Highest Score</p>
                  <p className="text-lg font-semibold">{summary.highestScore}%</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card id="recent-exams">
            <CardHeader>
              <CardTitle className="text-base">Recent Exams</CardTitle>
            </CardHeader>
            <CardContent>
              <RecentExamsTable attempts={attemptRows} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <RecentActivityFeed items={activity} />
          <ExamQuickActions weakTopicIds={weakTopicIds} reviewHref={reviewHref} />
        </div>
      </div>
    </div>
  );
}
