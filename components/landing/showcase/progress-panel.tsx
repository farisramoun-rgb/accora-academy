"use client";

import { useState } from "react";
import {
  Flame,
  Target,
  BookOpen,
  Percent,
  Gauge,
  CalendarClock,
  Lock,
  TrendingUp,
  TrendingDown,
  Minus,
  Lightbulb,
} from "lucide-react";
import { ProgressRing } from "@/components/study/progress-ring";
import { cn } from "@/lib/utils";

const TABS = ["Overview", "Readiness", "Heatmap", "Mock Exams", "Insights"] as const;
type Tab = (typeof TABS)[number];

const TILES = [
  { icon: Flame, label: "Streak", value: "12d" },
  { icon: Target, label: "Daily Goal", value: "80%" },
  { icon: BookOpen, label: "Topics", value: "84/120" },
  { icon: Percent, label: "Accuracy", value: "81%" },
];

const CHAPTERS = [
  { title: "Conceptual Framework", band: "mastered" as const, pct: 95 },
  { title: "Leases", band: "needsReview" as const, pct: 62 },
  { title: "Bond Amortization", band: "weak" as const, pct: 41 },
  { title: "Consolidations", band: "notStarted" as const, pct: 0 },
];

const BAND_BAR: Record<string, string> = {
  mastered: "bg-emerald-600",
  comfortable: "bg-emerald-400",
  needsReview: "bg-yellow-500",
  weak: "bg-orange-500",
  notStarted: "bg-muted",
};

const WEAK_TOPICS = [
  { name: "Bond Amortization", category: "Non-Current Liabilities", score: 54 },
  { name: "Consolidations", category: "Business Combinations", score: 48 },
];

/** Recreation of the real /progress page — the hero stat band, exam readiness (with its
 * explicit "heuristic, not a statistical model" framing), the chapter mastery heatmap and
 * mock-exam pass probability (both real Pro+-gated features, shown locked here the same way
 * they're locked in the real app for Free/Starter), and AI-generated insights + weak topics.
 * Same layout/labels as `app/(dashboard)/progress/page.tsx`, with realistic numbers instead of
 * the account's actual (empty demo) 0% state. No live data here — a static recreation, like the
 * rest of this showcase. */
export function ProgressPanel() {
  const [tab, setTab] = useState<Tab>("Overview");

  return (
    <div className="flex h-full flex-col">
      <h3 className="text-sm font-semibold">Progress</h3>
      <p className="text-xs text-muted-foreground">Track your study progress and achievements.</p>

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
          <div className="flex flex-1 items-center gap-3">
            <ProgressRing percent={78} size={56} strokeWidth={5} ringColorClassName="stroke-emerald-500">
              <span className="text-xs font-bold">78</span>
            </ProgressRing>
            <div className="grid flex-1 grid-cols-2 gap-2">
              {TILES.map((tile) => (
                <div key={tile.label} className="flex items-center gap-1.5 rounded-lg border p-1.5">
                  <div className="rounded-md bg-primary/10 p-1">
                    <tile.icon className="h-3 w-3 text-primary" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold leading-tight">{tile.value}</p>
                    <p className="truncate text-[9px] text-muted-foreground">{tile.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "Readiness" && (
          <>
            <div className="flex items-center gap-2 rounded-lg border p-2.5">
              <div className="rounded-md bg-primary/10 p-1.5">
                <Gauge className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] text-muted-foreground">Predicted Exam Score</p>
                <p className="text-xs font-semibold">74%</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border p-2.5">
              <div className="rounded-md bg-primary/10 p-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] text-muted-foreground">Days to Ready</p>
                <p className="text-xs font-semibold">32 days &middot; Medium confidence</p>
              </div>
            </div>
            <p className="mt-auto text-[9px] text-muted-foreground">
              A transparent pace/data heuristic blending coverage, accuracy, and consistency &mdash; not a statistical model.
            </p>
          </>
        )}

        {tab === "Heatmap" && (
          <>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {CHAPTERS.map((c) => (
                <div key={c.title}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="truncate">{c.title}</span>
                    <span className="text-muted-foreground">{c.pct}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full rounded-full bg-muted">
                    <div className={cn("h-1.5 rounded-full", BAND_BAR[c.band])} style={{ width: `${Math.max(c.pct, 4)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex shrink-0 items-center gap-1.5 rounded-lg border border-dashed p-2 text-[9px] text-muted-foreground">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              Chapter-by-chapter mastery &mdash; Pro plan and above
            </div>
          </>
        )}

        {tab === "Mock Exams" && (
          <>
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <TrendingUp className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              Score Trend: 58% &rarr; 67% &rarr; 78%
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed p-2.5 text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[10px] font-medium text-foreground">Pass Probability</p>
                <p className="text-[9px]">Pro plan and above &middot; a study estimate, not a guarantee</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5 rounded-lg border p-2 text-[10px]">
              <Minus className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
              Time used: 91% avg &middot; 0 timeouts
            </div>
          </>
        )}

        {tab === "Insights" && (
          <>
            <div className="flex items-start gap-1.5 rounded-lg border p-2">
              <Lightbulb className="h-3 w-3 shrink-0 text-amber-500" aria-hidden="true" />
              <p className="text-[10px] text-foreground/80">
                At your current pace, you&apos;ll cover the full syllabus about 9 days before your target exam date.
              </p>
            </div>
            <div className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {WEAK_TOPICS.map((t) => (
                <div key={t.name} className="flex items-center justify-between rounded-lg border p-2 text-[10px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.name}</p>
                    <p className="truncate text-[9px] text-muted-foreground">{t.category}</p>
                  </div>
                  <span className="shrink-0 font-medium text-destructive">{t.score}%</span>
                </div>
              ))}
            </div>
            <p className="mt-1.5 flex shrink-0 items-center gap-1 text-[9px] text-muted-foreground">
              <TrendingDown className="h-2.5 w-2.5" aria-hidden="true" />
              Real numbers, rule-based prose &mdash; not a live AI call
            </p>
          </>
        )}
      </div>
    </div>
  );
}
