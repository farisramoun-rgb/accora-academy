"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loading } from "@/components/shared/loading";
import { Clock, HelpCircle, Sparkles, CheckCircle2 } from "lucide-react";
import type { ExamTemplateSummary } from "@/types/exam-template";

const TYPE_LABEL: Record<string, string> = {
  MOCK: "Mock Exam",
  PRACTICE: "Practice Test",
  CUSTOM: "Custom Exam",
};

export default function ExamTemplatesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const examType = (searchParams.get("type") ?? "MOCK").toUpperCase();

  const [templates, setTemplates] = useState<(ExamTemplateSummary & { alreadyTaken?: boolean })[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mockExamAccessCount, setMockExamAccessCount] = useState<number | null>(null);
  const [mockExamRetakes, setMockExamRetakes] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`/api/exams/templates?type=${examType}`).then((res) => res.json()),
      fetch("/api/entitlements").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([templateData, entitlementData]) => {
        setTemplates(templateData.data ?? []);
        setMockExamAccessCount(entitlementData?.data?.mockExamAccessCount ?? null);
        setMockExamRetakes(entitlementData?.data?.mockExamRetakes ?? null);
      })
      .finally(() => setLoading(false));
  }, [examType]);

  async function handleStart(id: string) {
    setStartingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/exams/templates/${id}/start`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start this exam.");
        return;
      }
      router.push(`/exams/${data.data.id}`);
    } finally {
      setStartingId(null);
    }
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: TYPE_LABEL[examType] ?? examType }]} />
      <PageHeader title={TYPE_LABEL[examType] ?? examType} description="Pick a prepared exam, or generate one with AI." />

      {examType === "MOCK" && mockExamAccessCount !== null && (
        <p className="text-sm text-muted-foreground">
          Your plan includes {mockExamAccessCount} mock exam{mockExamAccessCount === 1 ? "" : "s"} and{" "}
          {mockExamRetakes ?? 0} retake{mockExamRetakes === 1 ? "" : "s"} per exam.{" "}
          <Link href="/settings/billing" className="underline">
            Upgrade
          </Link>{" "}
          for the full library, unlimited retakes, and adaptive difficulty.
        </p>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No {TYPE_LABEL[examType]?.toLowerCase() ?? "exams"} have been published yet.
            </p>
            <Button asChild>
              <a href={`/exams/generate?type=${examType}`}>
                <Sparkles className="h-4 w-4" />
                Generate one with AI instead
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{t.title}</CardTitle>
                  {t.alreadyTaken && (
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Taken
                    </Badge>
                  )}
                </div>
                {t.description && <p className="text-sm text-muted-foreground">{t.description}</p>}
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <HelpCircle className="h-4 w-4" />
                    {t.questionCount} questions
                  </span>
                  {t.timeLimit && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {t.timeLimit} min
                    </span>
                  )}
                  <span>Passing: {t.passingScore}%</span>
                </div>
                <Button
                  className="w-full"
                  onClick={() => handleStart(t.id)}
                  disabled={startingId === t.id || t.poolSize === 0}
                >
                  {startingId === t.id ? "Starting..." : t.alreadyTaken ? "Retake Exam" : "Start Exam"}
                </Button>
              </CardContent>
            </Card>
          ))}

          <Card className="border-dashed">
            <CardContent className="flex h-full flex-col items-center justify-center gap-3 py-10 text-center">
              <Sparkles className="h-6 w-6 text-primary" />
              <p className="text-sm text-muted-foreground">Want something different?</p>
              <Button variant="outline" asChild>
                <a href={`/exams/generate?type=${examType}`}>Generate one with AI</a>
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
