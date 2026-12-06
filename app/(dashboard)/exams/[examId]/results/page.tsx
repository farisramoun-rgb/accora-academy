"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { ResultCard } from "@/components/exams/result-card";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/shared/loading";
import { CheckCircle2, XCircle, TrendingUp, Timer, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { FlagQuestionButton } from "@/components/exams/flag-question-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExamResult } from "@/types/exam";

interface PassProbability {
  probability: number;
  attemptsConsidered: number;
  recentAverageScore: number;
  weakTopicCount: number;
}

export default function ExamResultsPage() {
  const searchParams = useSearchParams();
  const attemptId = searchParams.get("attemptId");
  const [result, setResult] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [passProbability, setPassProbability] = useState<PassProbability | null>(null);

  useEffect(() => {
    if (!attemptId) {
      setLoading(false);
      return;
    }
    fetch(`/api/exams/attempts/${attemptId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setResult(data?.data ?? null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [attemptId]);

  useEffect(() => {
    if (!result?.certificationId) return;
    fetch(`/api/exams/pass-probability?certificationId=${result.certificationId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPassProbability(data?.data ?? null))
      .catch(() => {});
  }, [result?.certificationId]);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  if (!result) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Results" }]} />
        <PageHeader title="Exam Results" />
        <p className="text-muted-foreground">Couldn&apos;t find that exam attempt.</p>
        <Button asChild variant="outline">
          <Link href="/exams">Back to Exams</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Results" }]} />
      <PageHeader title="Exam Results" description={result.examTitle} />

      <div className="mx-auto max-w-lg">
        <ResultCard
          score={result.score}
          passed={result.passed}
          passingScore={result.passingScore}
          totalQuestions={result.totalQuestions}
          correctAnswers={result.correctAnswers}
          timeTaken={result.timeTaken}
        />

        {passProbability && (
          <Card className="mt-4">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <TrendingUp className="h-4 w-4 text-primary" />
                Estimated Pass Probability
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{passProbability.probability}%</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Based on your last {passProbability.attemptsConsidered} mock exam
                {passProbability.attemptsConsidered === 1 ? "" : "s"} (avg {passProbability.recentAverageScore}%)
                {passProbability.weakTopicCount > 0 &&
                  ` and ${passProbability.weakTopicCount} weak topic${passProbability.weakTopicCount === 1 ? "" : "s"}`}
                . A study estimate, not a guarantee.
              </p>
            </CardContent>
          </Card>
        )}

        {result.topicBreakdown && result.topicBreakdown.length > 0 && (
          <Card className="mt-4">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Score Breakdown by Topic</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {result.topicBreakdown.map((row) => {
                const pct = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
                return (
                  <div key={row.topicId ?? row.topicTitle} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{row.topicTitle}</span>
                    <span className={cn("font-medium", pct < 70 && "text-destructive")}>
                      {row.correct}/{row.total} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <div className="mt-6 flex gap-4">
          <Button asChild variant="outline" className="flex-1">
            <Link href="/exams">Back to Exams</Link>
          </Button>
          <Button asChild className="flex-1">
            <Link href="/exams/generate">Take Another Exam</Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-3">
        <h2 className="font-semibold">Review Answers</h2>
        {result.questions.map((q, i) => {
          const tbs = Array.isArray(q.tbsTasks) && q.tbsTasks.length > 0;
          const userTbs: Record<string, string> = (() => {
            try { return JSON.parse(q.userAnswer || "{}"); } catch { return {}; }
          })();
          return (
          <div
            key={q.questionId}
            className={cn(
              "rounded-lg border p-4",
              tbs
                ? "border-border bg-muted/20"
                : q.isCorrect
                  ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/20"
                  : "border-destructive/30 bg-destructive/5"
            )}
          >
            <div className="flex items-start gap-2">
              {tbs ? (
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              ) : q.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">
                    {i + 1}. {q.question}
                  </p>
                  {q.timeSpentSeconds != null && result.expectedSecondsPerQuestion != null && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      <Timer className="h-3 w-3" />
                      {q.timeSpentSeconds}s
                      {q.timeSpentSeconds > result.expectedSecondsPerQuestion * 1.3
                        ? " (slower than pace)"
                        : q.timeSpentSeconds < result.expectedSecondsPerQuestion * 0.5
                          ? " (faster than pace)"
                          : ""}
                    </span>
                  )}
                </div>
                {tbs ? (
                  <div className="mt-2 space-y-3">
                    {q.tbsScenario && (
                      <div className="rounded-lg border bg-muted/30 p-3 text-sm whitespace-pre-line">
                        {q.tbsScenario}
                      </div>
                    )}
                    {q.tbsTasks!.map((task, taskIdx) => (
                      <div key={taskIdx} className="space-y-1">
                        <p className="text-sm font-medium">
                          Task {taskIdx + 1}. {task.prompt}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Your answer:{" "}
                          <span className="whitespace-pre-line text-foreground">
                            {userTbs[String(taskIdx)]?.trim() ? userTbs[String(taskIdx)] : "(no answer)"}
                          </span>
                        </p>
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2 dark:border-emerald-900 dark:bg-emerald-950/20">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Model answer</p>
                          <p className="mt-0.5 text-sm whitespace-pre-line">{task.answer}</p>
                          {task.explanation && (
                            <p className="mt-1 text-xs text-muted-foreground">{task.explanation}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Your answer: <span className={cn(!q.isCorrect && "text-destructive")}>{q.userAnswer || "(no answer)"}</span>
                    </p>
                    {!q.isCorrect && (
                      <p className="text-sm text-muted-foreground">
                        Correct answer: <span className="text-emerald-600">{q.correctAnswer}</span>
                      </p>
                    )}
                    {q.explanation && (
                      <p className="mt-1 text-sm text-muted-foreground">{q.explanation}</p>
                    )}
                  </>
                )}
                {q.options && q.distractorRationale && q.distractorRationale.some(Boolean) && (
                  <div className="mt-2 space-y-1 rounded-lg border border-dashed p-2">
                    <p className="text-xs font-semibold text-muted-foreground">Step-by-step: why each option is right or wrong</p>
                    {q.options.map((option, optIndex) =>
                      q.distractorRationale?.[optIndex] ? (
                        <p key={optIndex} className="text-xs text-muted-foreground">
                          <span className={cn("font-medium", option === q.correctAnswer && "text-emerald-600")}>
                            {option}:
                          </span>{" "}
                          {q.distractorRationale[optIndex]}
                        </p>
                      ) : null
                    )}
                  </div>
                )}
              </div>
              {q.sourceQuestionId && <FlagQuestionButton questionId={q.sourceQuestionId} />}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
