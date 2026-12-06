"use client";

import { useState } from "react";
import {
  FileText,
  PenLine,
  Sparkles,
  History,
  Lock,
  Layers,
  Flag,
  Gauge,
  Check,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = ["Overview", "Generate", "Templates", "Results", "History"] as const;
type Tab = (typeof TABS)[number];

const EXAM_TYPES = [
  { icon: FileText, title: "Mock Exams", stat: "12 Taken" },
  { icon: PenLine, title: "Practice Tests", stat: "34 Taken" },
  { icon: Sparkles, title: "Custom Exam", stat: "Create New" },
  { icon: History, title: "Past Exams", stat: "12 Attempts" },
];

const TEMPLATES = [
  { title: "Full FAR Mock Exam", meta: "75 Qs · 4 hrs", adaptive: true },
  { title: "Leases & Revenue Quiz", meta: "25 Qs · 40 min", adaptive: false },
];

const ATTEMPTS = [
  { title: "Full FAR Mock Exam", score: 78, date: "Jul 12" },
  { title: "Leases & Revenue Quiz", score: 64, date: "Jul 8" },
];

/** Recreation of the real /exams section — the hub, exam generation (with real pool size and
 * Pro+-gated custom builder), templates (with the adaptive-difficulty heuristic), results
 * review (with the pass-probability heuristic, honestly labeled), and flagged
 * questions/history. Same layout/labels as `app/(dashboard)/exams/*`, with realistic numbers
 * instead of the account's actual (empty demo) 0-taken state. No live data here — a static
 * recreation, like the rest of this showcase. */
export function ExamScreen() {
  const [tab, setTab] = useState<Tab>("Overview");

  return (
    <div className="flex h-full flex-col">
      <h3 className="text-sm font-semibold">Exams</h3>
      <p className="text-xs text-muted-foreground">Practice, simulate, and master your exam performance</p>

      <div className="mt-2 flex gap-1 overflow-x-auto border-b" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tab}
            onClick={() => setTab(t)}
            className={cn(
              "shrink-0 border-b-2 px-2 py-1.5 text-[10px] font-medium transition-colors",
              t === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-background p-3">
        {tab === "Overview" && (
          <div className="grid flex-1 grid-cols-2 gap-2">
            {EXAM_TYPES.map((e) => (
              <div key={e.title} className="flex flex-col justify-center rounded-xl border p-2.5">
                <div className="inline-flex w-fit rounded-md bg-primary/10 p-1.5">
                  <e.icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-[11px] font-semibold">{e.title}</p>
                <p className="text-[9px] font-medium text-primary">{e.stat}</p>
              </div>
            ))}
          </div>
        )}

        {tab === "Generate" && (
          <>
            <div className="rounded-lg border p-2.5">
              <p className="text-[9px] text-muted-foreground">Section</p>
              <p className="text-xs font-semibold">FAR &middot; Leases</p>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border p-2.5">
              <div className="rounded-md bg-primary/10 p-1.5">
                <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] text-muted-foreground">Question Pool</p>
                <p className="text-xs font-semibold">142 questions available</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed p-2.5 text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p className="text-[10px]">Custom Exam Builder &mdash; Pro plan and above</p>
            </div>
            <span className="mt-auto w-fit self-start rounded-md bg-primary px-3 py-1.5 text-[10px] font-medium text-primary-foreground">
              Generate Exam
            </span>
          </>
        )}

        {tab === "Templates" && (
          <div className="space-y-2">
            {TEMPLATES.map((t) => (
              <div key={t.title} className="rounded-lg border p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold">{t.title}</p>
                    <p className="text-[9px] text-muted-foreground">{t.meta}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-[9px] font-medium text-primary-foreground">
                    Start
                  </span>
                </div>
                {t.adaptive && (
                  <span className="mt-1.5 flex w-fit items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[9px] font-medium text-violet-700 dark:bg-violet-950/40 dark:text-violet-400">
                    <Gauge className="h-2.5 w-2.5" aria-hidden="true" />
                    Adaptive difficulty
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "Results" && (
          <>
            <div className="flex items-center justify-between rounded-lg border p-2.5">
              <div>
                <p className="text-[9px] text-muted-foreground">Full FAR Mock Exam</p>
                <p className="text-xs font-semibold">39 / 50 correct &middot; 78%</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] text-muted-foreground">Pass Probability</p>
                <p className="text-xs font-semibold text-primary">62%</p>
              </div>
            </div>
            <p className="mt-1 text-[9px] text-muted-foreground">A study estimate based on your recent scores, not a guarantee.</p>

            <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              <div className="rounded-lg border p-2">
                <p className="text-[10px] font-medium">Which of the following is a finance lease indicator?</p>
                <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <X className="h-3 w-3 text-destructive" aria-hidden="true" />
                  Your answer: Renewal option
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Correct: Transfer of ownership
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "History" && (
          <>
            <div className="flex items-center gap-1.5 rounded-lg border p-2">
              <Flag className="h-3 w-3 text-orange-500" aria-hidden="true" />
              <p className="text-[10px]">3 flagged questions for review</p>
            </div>

            <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {ATTEMPTS.map((a) => (
                <div key={a.title} className="flex items-center justify-between rounded-lg border p-2 text-[10px]">
                  <span className="min-w-0 truncate">{a.title}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {a.score}% &middot; {a.date}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-2 shrink-0 border-t pt-2 text-[9px] text-muted-foreground">
              Free: 1 exam, 0 retakes &middot; Starter: 2 exams, 1 retake &middot; Pro+: Unlimited
            </p>
          </>
        )}
      </div>
    </div>
  );
}
