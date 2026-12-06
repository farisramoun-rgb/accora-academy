"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, History, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

interface HistoryRow {
  id: string;
  userAnswer: string;
  isCorrect: boolean;
  answeredAt: string;
  question: {
    id: string;
    question: string;
    correctAnswer: string | null;
    difficulty: string;
    topic: { id: string; title: string } | null;
    certification: { id: string; name: string } | null;
  };
}

export default function ProblemHistoryPage() {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/questions/history")
      .then(async (res) => {
        if (res.status === 403) {
          setForbidden(true);
          return;
        }
        const data = await res.json();
        setRows(data.data ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Problem History" }]} />
      <PageHeader title="Problem History" description="Every practice problem you've answered, most recent first." />

      {forbidden ? (
        <EmptyState
          icon={<Lock className="h-8 w-8 text-muted-foreground" />}
          title="Requires Pro or higher"
          description="The problem history log is available on the Pro, Elite, and Unlimited plans."
        >
          <Button asChild>
            <Link href="/settings/billing">Upgrade</Link>
          </Button>
        </EmptyState>
      ) : !rows || rows.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8 text-muted-foreground" />}
          title="No problems answered yet"
          description="Take a practice exam to start building your history."
        />
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-2 rounded-lg border p-3">
              {r.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm">{r.question.question}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Your answer: <span className={cn(!r.isCorrect && "text-destructive")}>{r.userAnswer || "(no answer)"}</span>
                  {!r.isCorrect && r.question.correctAnswer && (
                    <>
                      {" "}
                      · Correct: <span className="text-emerald-600">{r.question.correctAnswer}</span>
                    </>
                  )}
                </p>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {r.question.certification && <Badge variant="secondary">{r.question.certification.name}</Badge>}
                  {r.question.topic && <Badge variant="outline">{r.question.topic.title}</Badge>}
                  <span>{new Date(r.answeredAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
