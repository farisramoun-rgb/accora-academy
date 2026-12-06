"use client";

import { useState } from "react";
import {
  Play,
  Target,
  CalendarRange,
  Star,
  Clock,
  HelpCircle,
  TrendingUp,
  FileBarChart,
  TriangleAlert,
  Volume2,
  Languages,
  Bookmark,
  StickyNote,
  Bot,
} from "lucide-react";
import { ProgressRing } from "@/components/study/progress-ring";
import { cn } from "@/lib/utils";

const TABS = ["Overview", "Study Plan", "Weak Areas", "Lesson"] as const;
type Tab = (typeof TABS)[number];

const TOPICS = [
  { order: "1.1", title: "Conceptual Framework", percent: 100 },
  { order: "1.2", title: "Leases", percent: 65 },
  { order: "1.3", title: "Revenue Recognition", percent: 100 },
  { order: "1.4", title: "Bond Amortization", percent: 40 },
  { order: "2.1", title: "Consolidations", percent: 0 },
];

const WEAK_AREAS = [
  { title: "Bond Amortization", score: 54, band: "red" as const },
  { title: "Leases", score: 65, band: "orange" as const },
  { title: "Consolidations", score: 48, band: "red" as const },
  { title: "Deferred Tax", score: 72, band: "green" as const },
];

const BAND_DOT: Record<string, string> = { red: "bg-red-500", orange: "bg-orange-500", green: "bg-emerald-500" };
const BAND_BAR: Record<string, string> = { red: "bg-red-500", orange: "bg-orange-500", green: "bg-emerald-500" };

/** Recreation of the real /study section — the overview page (progress + course content), the
 * Study Plan and Weak Areas cards, and a compact preview of the topic lesson page (meta cards,
 * insight callout, quick check, notes, listen/language/AI tutor affordances). Same layout as
 * `app/(dashboard)/study/page.tsx` and `app/(dashboard)/study/[chapterId]/[topicId]/page.tsx`,
 * with realistic in-progress numbers instead of the account's actual (empty demo) 0% state. No
 * live data or AI calls here — a static recreation, like the rest of this showcase. */
export function StudyPanel() {
  const [tab, setTab] = useState<Tab>("Overview");

  return (
    <div className="flex h-full flex-col">
      <h3 className="text-sm font-semibold">Study</h3>
      <p className="text-xs text-muted-foreground">Learn, practice, and master every topic</p>

      <div className="mt-2 flex gap-1 border-b" role="tablist">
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
          <>
            <div className="flex items-center gap-2.5">
              <ProgressRing percent={62} size={36} strokeWidth={4} ringColorClassName="stroke-primary">
                <span className="text-[9px] font-bold">62%</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">CPA Progress</p>
                <p className="text-[9px] text-muted-foreground">74/120 topics</p>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-md bg-primary px-2 py-1 text-[9px] font-medium text-primary-foreground">
                <Play className="h-2 w-2 fill-current" />
                Continue
              </span>
            </div>

            <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto border-t pt-2.5">
              {TOPICS.map((t) => (
                <div key={t.order} className="flex items-center gap-2">
                  <ProgressRing
                    percent={t.percent}
                    size={18}
                    strokeWidth={2}
                    ringColorClassName={t.percent >= 100 ? "stroke-emerald-500" : t.percent > 0 ? "stroke-primary" : "stroke-muted"}
                  >
                    <span className="text-[6px] font-bold">{t.percent}</span>
                  </ProgressRing>
                  <p className="min-w-0 flex-1 truncate text-[10px] font-medium">
                    <span className="text-muted-foreground">{t.order}</span> {t.title}
                  </p>
                </div>
              ))}
            </div>

            <span className="mt-2 flex w-fit shrink-0 items-center gap-1 self-start rounded-full border px-2 py-1 text-[9px] text-muted-foreground">
              <Bookmark className="h-2.5 w-2.5" aria-hidden="true" />
              3 bookmarked
            </span>
          </>
        )}

        {tab === "Study Plan" && (
          <>
            <div className="flex items-center justify-between rounded-lg border p-2.5">
              <div className="flex items-center gap-2">
                <div className="rounded-md bg-primary/10 p-1.5">
                  <Target className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] text-muted-foreground">Daily Goal</p>
                  <p className="text-xs font-semibold">30 min</p>
                </div>
              </div>
              <ProgressRing percent={80} size={26} strokeWidth={3} ringColorClassName="stroke-primary">
                <span className="text-[7px] font-bold">80%</span>
              </ProgressRing>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-lg border p-2.5">
              <div className="flex items-center gap-2">
                <div className="rounded-md bg-primary/10 p-1.5">
                  <CalendarRange className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] text-muted-foreground">Weekly Goal</p>
                  <p className="text-xs font-semibold">3 of 5 topics</p>
                </div>
              </div>
              <ProgressRing percent={60} size={26} strokeWidth={3} ringColorClassName="stroke-primary">
                <span className="text-[7px] font-bold">60%</span>
              </ProgressRing>
            </div>
            <div className="mt-2 flex items-center justify-between border-t pt-2.5">
              <p className="text-[10px] text-muted-foreground">
                Target exam: <span className="font-medium text-foreground">March 15, 2027</span>
              </p>
              <span className="text-[10px] font-medium text-primary">238 days left</span>
            </div>
          </>
        )}

        {tab === "Weak Areas" && (
          <div className="space-y-2.5">
            {WEAK_AREAS.map((area) => (
              <div key={area.title} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", BAND_DOT[area.band])} />
                    <span className="truncate">{area.title}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">{area.score}%</span>
                </div>
                <div className="h-1 w-full rounded-full bg-muted">
                  <div className={cn("h-1 rounded-full", BAND_BAR[area.band])} style={{ width: `${area.score}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "Lesson" && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-lg border p-1.5">
                <div className="flex items-center gap-1">
                  <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  <span className="text-[8px] text-muted-foreground">Exam Weight</span>
                </div>
                <p className="mt-0.5 text-[10px] font-semibold text-amber-500">High</p>
              </div>
              <div className="rounded-lg border p-1.5">
                <div className="flex items-center gap-1">
                  <Clock className="h-2.5 w-2.5 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[8px] text-muted-foreground">Learning Time</span>
                </div>
                <p className="mt-0.5 text-[10px] font-semibold">15 min</p>
              </div>
              <div className="rounded-lg border p-1.5">
                <div className="flex items-center gap-1">
                  <HelpCircle className="h-2.5 w-2.5 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[8px] text-muted-foreground">Questions</span>
                </div>
                <p className="mt-0.5 text-[10px] font-semibold">8-10 MCQs</p>
              </div>
              <div className="rounded-lg border p-1.5">
                <div className="flex items-center gap-1">
                  <TrendingUp className="h-2.5 w-2.5 text-orange-400" aria-hidden="true" />
                  <span className="text-[8px] text-muted-foreground">TBS Chance</span>
                </div>
                <p className="mt-0.5 text-[10px] font-semibold text-orange-400">Medium</p>
              </div>
            </div>

            <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              <div className="rounded-lg border border-orange-200 bg-orange-50 p-2 dark:border-orange-900 dark:bg-orange-950/30">
                <div className="flex items-center gap-1.5">
                  <TriangleAlert className="h-3 w-3 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                  <span className="text-[10px] font-semibold text-orange-700 dark:text-orange-400">Common Mistake</span>
                </div>
                <p className="mt-1 text-[10px] text-foreground/80">
                  Students often confuse operating and finance leases under the new standard.
                </p>
              </div>
              <div className="rounded-lg border border-violet-200 bg-violet-50 p-2 dark:border-violet-900 dark:bg-violet-950/30">
                <div className="flex items-center gap-1.5">
                  <FileBarChart className="h-3 w-3 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                  <span className="text-[10px] font-semibold text-violet-700 dark:text-violet-400">Exam Insight</span>
                </div>
                <p className="mt-1 text-[10px] text-foreground/80">
                  This topic appears in roughly 1 of every 3 FAR exams as a TBS question.
                </p>
              </div>
            </div>

            <div className="mt-2 flex shrink-0 items-center justify-between pt-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <span className="rounded-md bg-primary px-2 py-1 text-[9px] font-medium text-primary-foreground">
                Start Practice (5)
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
