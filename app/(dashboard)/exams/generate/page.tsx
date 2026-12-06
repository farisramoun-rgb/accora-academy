"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Loading } from "@/components/shared/loading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Sparkles, Lock } from "lucide-react";
import type { Certification } from "@/types/progress";

const EXAM_TYPE_DEFAULTS: Record<string, { questionCount: number; timeLimit: number; label: string }> = {
  MOCK: { questionCount: 66, timeLimit: 240, label: "Mock Exam" },
  PRACTICE: { questionCount: 10, timeLimit: 20, label: "Practice Test" },
  CUSTOM: { questionCount: 15, timeLimit: 30, label: "Custom Exam" },
};

export default function GenerateExamPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const examType = (searchParams.get("type") ?? "CUSTOM").toUpperCase();
  const defaults = EXAM_TYPE_DEFAULTS[examType] ?? EXAM_TYPE_DEFAULTS.CUSTOM;

  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [certificationId, setCertificationId] = useState("");
  const [questionCount, setQuestionCount] = useState(String(defaults.questionCount));
  const [timeLimit, setTimeLimit] = useState(String(defaults.timeLimit));
  const [difficulty, setDifficulty] = useState("MIXED");
  const [tutorMode, setTutorMode] = useState(false);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(
    searchParams.get("topics")?.split(",").filter(Boolean) ?? []
  );
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [poolSize, setPoolSize] = useState<number | null>(null);
  const [canUseCustomBuilder, setCanUseCustomBuilder] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/study").then((res) => res.json()),
      fetch("/api/entitlements").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([studyData, entitlementData]) => {
        const certs: Certification[] = studyData.data ?? [];
        setCertifications(certs);
        const preselected = searchParams.get("topics")?.split(",").filter(Boolean) ?? [];
        const certWithTopic =
          preselected.length > 0
            ? certs.find((c) => c.chapters.some((ch) => ch.topics.some((t) => preselected.includes(t.id))))
            : undefined;
        setCertificationId(certWithTopic?.id ?? certs[0]?.id ?? "");
        if (entitlementData) setCanUseCustomBuilder(!!entitlementData.data?.customQuizBuilder);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCert = useMemo(
    () => certifications.find((c) => c.id === certificationId),
    [certifications, certificationId]
  );

  useEffect(() => {
    if (!certificationId) return;
    fetch(`/api/exams/pool-size?certificationId=${certificationId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPoolSize(data?.data?.poolSize ?? null))
      .catch(() => setPoolSize(null));
  }, [certificationId]);

  const blockedByCustomGate = examType === "CUSTOM" && !loading && !canUseCustomBuilder;

  function toggleTopic(topicId: string) {
    setSelectedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  }

  async function handleGenerate() {
    if (!certificationId) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/exams/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificationId,
          questionCount: Number(questionCount) || 10,
          timeLimit: Number(timeLimit) || undefined,
          difficulty,
          topicIds: selectedTopicIds.length > 0 ? selectedTopicIds : undefined,
          examType,
          tutorMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate exam.");
        return;
      }
      router.push(`/exams/${data.data.id}`);
    } catch {
      setError("Failed to generate exam. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: defaults.label }]} />
      <PageHeader title={`Generate ${defaults.label}`} description="Configure and generate an AI-powered exam." />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Certification</Label>
            <Select value={certificationId} onValueChange={(v) => setCertificationId(v ?? "")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select certification" />
              </SelectTrigger>
              <SelectContent>
                {certifications.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {poolSize !== null && (
              <p className="text-xs text-muted-foreground">{poolSize} problems accessible on your plan</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Number of Questions</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={questionCount}
                onChange={(e) => setQuestionCount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Time Limit (min)</Label>
              <Input
                type="number"
                min={5}
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Difficulty</Label>
            <Select value={difficulty} onValueChange={(v) => setDifficulty(v ?? "MIXED")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EASY">Easy</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="HARD">Hard</SelectItem>
                <SelectItem value="MIXED">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={tutorMode} onCheckedChange={(v) => setTutorMode(!!v)} />
            Tutor mode — see if you're right immediately after each question
          </label>

          {selectedCert && (
            <div className="space-y-1.5">
              <Label>Topics (optional — leave blank for full coverage)</Label>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border p-3">
                {selectedCert.chapters.flatMap((chapter) =>
                  chapter.topics.map((topic) => (
                    <label key={topic.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedTopicIds.includes(topic.id)}
                        onCheckedChange={() => toggleTopic(topic.id)}
                      />
                      {chapter.title} — {topic.title}
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          {blockedByCustomGate ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              <Lock className="h-4 w-4 shrink-0" />
              Custom quiz builder requires the Pro plan or higher.
            </div>
          ) : (
            <Button onClick={handleGenerate} disabled={generating || !certificationId} className="w-full">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "Generating..." : "Generate Exam"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
