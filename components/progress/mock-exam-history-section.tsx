"use client";

import Link from "next/link";
import {
  LineChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { History, Clock, TrendingUp, AlertTriangle, Lock } from "lucide-react";
import type { MockExamHistory, MockResult } from "@/services/mock-exam-history.service";

const RESULT_STYLE: Record<MockResult, { icon: string; label: string; text: string }> = {
  pass: { icon: "✅", label: "Pass", text: "text-emerald-600" },
  close: { icon: "⚠️", label: "Close", text: "text-orange-600" },
  fail: { icon: "❌", label: "Fail", text: "text-red-600" },
};

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

interface TooltipPayload {
  active?: boolean;
  payload?: { payload: { title: string; score: number; date: string } }[];
}

function ChartTooltip({ active, payload }: TooltipPayload) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border bg-popover p-2 text-xs shadow-md">
      <p className="font-medium">{p.title}</p>
      <p className="text-muted-foreground">{new Date(p.date).toLocaleDateString()}</p>
      <p className="font-semibold">{p.score}%</p>
    </div>
  );
}

export function MockExamHistorySection({
  history,
  canSeePassProbability = true,
}: {
  history: MockExamHistory | null;
  canSeePassProbability?: boolean;
}) {
  if (!history || history.exams.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mock Exam History</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<History className="h-8 w-8 text-muted-foreground" />}
            title="No mock exams yet"
            description="Take a mock exam to start tracking your score trend over time."
          />
        </CardContent>
      </Card>
    );
  }

  const { exams, passingScore, scoreTrendDeltaPoints, currentStatus, passProbabilityFromLatestMock, timeManagement, weakestTopicAreas } =
    history;
  const statusStyle = currentStatus ? RESULT_STYLE[currentStatus] : null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Mock Exam History</h2>
        <p className="text-sm text-muted-foreground">Track all mock exams taken and improvement over time.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Score Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={exams} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                <XAxis dataKey="title" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} className="text-muted-foreground" />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine
                  y={passingScore}
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  className="text-muted-foreground"
                  label={{ value: `Passing ${passingScore}%`, position: "insideTopRight", fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ r: 4, fill: "hsl(var(--primary))" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              Score Trend: {exams.map((e) => `${e.score}%`).join(" → ")}
              {scoreTrendDeltaPoints !== null && (
                <span className={cn("ml-2 font-medium", scoreTrendDeltaPoints >= 0 ? "text-emerald-600" : "text-red-600")}>
                  {scoreTrendDeltaPoints >= 0 ? "📈" : "📉"} {scoreTrendDeltaPoints >= 0 ? "+" : ""}
                  {scoreTrendDeltaPoints} pts
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              Passing Score: <span className="font-medium text-foreground">{passingScore}%</span>
            </span>
            {statusStyle && (
              <span className="text-muted-foreground">
                Current Status:{" "}
                <span className={cn("font-medium", statusStyle.text)}>
                  {statusStyle.icon} {currentStatus === "pass" ? "Passing range" : currentStatus === "close" ? "Close range" : "Below passing"}
                </span>
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="p-3 font-medium">Exam</th>
                <th className="p-3 font-medium">Date</th>
                <th className="p-3 font-medium">Score</th>
                <th className="p-3 font-medium">Result</th>
                <th className="p-3 font-medium">Time Used</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {exams.map((e) => {
                const style = RESULT_STYLE[e.result];
                return (
                  <tr key={e.attemptId} className="hover:bg-muted/50">
                    <td className="p-3">
                      <Link href={`/exams/${e.examId}/results?attemptId=${e.attemptId}`} className="hover:underline">
                        {e.title}
                      </Link>
                    </td>
                    <td className="p-3 text-muted-foreground">{new Date(e.date).toLocaleDateString()}</td>
                    <td className="p-3 font-medium">{e.score}%</td>
                    <td className={cn("p-3 font-medium", style.text)}>
                      {style.icon} {style.label}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {formatDuration(e.timeTakenSeconds)}
                      {e.isLatest && <span className="ml-2 text-xs text-primary">← Latest</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" />
              Pass Probability
            </div>
            {canSeePassProbability ? (
              <>
                <p className="mt-1 text-2xl font-bold">
                  {passProbabilityFromLatestMock !== null ? `${passProbabilityFromLatestMock}%` : "N/A"}
                </p>
                <p className="text-xs text-muted-foreground">Based on your latest mock score</p>
              </>
            ) : (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Pro plan and above
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Time Management
            </div>
            <p className="mt-1 text-2xl font-bold">
              {timeManagement.avgTimeUsedPercent !== null ? `${timeManagement.avgTimeUsedPercent}%` : "N/A"}
            </p>
            <p className="text-xs text-muted-foreground">
              Avg. time used
              {timeManagement.ranOutOfTimeCount > 0 &&
                ` · Ran out of time ${timeManagement.ranOutOfTimeCount}x`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
              <AlertTriangle className="h-3.5 w-3.5" />
              Where You Lost Points
            </div>
            {weakestTopicAreas.length === 0 ? (
              <p className="text-xs text-muted-foreground">Not enough mock data yet.</p>
            ) : (
              <div className="space-y-0.5">
                {weakestTopicAreas.slice(0, 3).map((t) => (
                  <p key={t.topicId} className="truncate text-xs">
                    {t.title} <span className="text-muted-foreground">({t.accuracy}%)</span>
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
