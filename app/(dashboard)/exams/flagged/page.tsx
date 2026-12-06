"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Flag, Lock } from "lucide-react";

interface FlaggedRow {
  id: string;
  note: string | null;
  createdAt: string;
  question: {
    id: string;
    question: string;
    difficulty: string;
    topic: { id: string; title: string } | null;
    certification: { id: string; name: string } | null;
  };
}

export default function FlaggedQuestionsPage() {
  const [rows, setRows] = useState<FlaggedRow[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/questions/flagged")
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

  async function handleUnflag(questionId: string) {
    setRows((prev) => prev?.filter((r) => r.question.id !== questionId) ?? null);
    await fetch("/api/questions/flag", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Flagged Questions" }]} />
      <PageHeader title="Flagged Questions" description="Problems you've marked for review." />

      {forbidden ? (
        <EmptyState
          icon={<Lock className="h-8 w-8 text-muted-foreground" />}
          title="Requires Pro or higher"
          description="Flagging problems for review is available on the Pro, Elite, and Unlimited plans."
        >
          <Button asChild>
            <Link href="/settings/billing">Upgrade</Link>
          </Button>
        </EmptyState>
      ) : !rows || rows.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-8 w-8 text-muted-foreground" />}
          title="No flagged questions yet"
          description="Flag a problem during practice or from your exam results to revisit it here."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3 rounded-lg border p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{r.question.question}</p>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {r.question.certification && <Badge variant="secondary">{r.question.certification.name}</Badge>}
                  {r.question.topic && <Badge variant="outline">{r.question.topic.title}</Badge>}
                  <Badge variant="outline">{r.question.difficulty}</Badge>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => handleUnflag(r.question.id)}>
                Unflag
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
