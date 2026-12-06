"use client";

import { useEffect, useState } from "react";
import { Flame, CalendarDays } from "lucide-react";
import { ProgressRing } from "@/components/study/progress-ring";
import { WeekActivityStrip } from "@/components/dashboard/week-activity-strip";

interface SummaryData {
  streak: number;
  weekActivity: { label: string; date: string; active: boolean; isToday: boolean }[];
  todayGoal: { done: number; goal: number; percent: number };
  nextExam: { certName: string | null; targetExamDate: string; daysLeft: number } | null;
}

export function SidebarWidgets({ collapsed = false }: { collapsed?: boolean }) {
  const [data, setData] = useState<SummaryData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard/summary")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) return null;

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-4 px-2 py-3">
        <div
          title={`Study streak: ${data.streak} day${data.streak === 1 ? "" : "s"}`}
          className="flex flex-col items-center gap-0.5 text-primary"
        >
          <Flame className="h-5 w-5" />
          <span className="text-[10px] font-semibold leading-none">{data.streak}</span>
        </div>

        <div title={`Today's goal: ${data.todayGoal.done}/${data.todayGoal.goal} min (${data.todayGoal.percent}%)`}>
          <ProgressRing percent={data.todayGoal.percent} size={28} strokeWidth={3}>
            <span className="text-[9px] font-medium">{data.todayGoal.percent}%</span>
          </ProgressRing>
        </div>

        {data.nextExam && (
          <div
            title={`Next exam${data.nextExam.certName ? `: ${data.nextExam.certName}` : ""} — ${
              data.nextExam.daysLeft >= 0 ? `in ${data.nextExam.daysLeft} days` : "passed"
            }`}
          >
            <CalendarDays className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 px-3 py-3">
      <div className="rounded-lg border bg-gradient-to-br from-primary to-accent p-3 text-primary-foreground">
        <div className="flex items-center gap-2">
          <Flame className="h-5 w-5" />
          <div>
            <p className="text-xs opacity-90">Study Streak</p>
            <p className="text-lg font-bold leading-none">{data.streak} Days</p>
          </div>
        </div>
        <div className="mt-2">
          <WeekActivityStrip days={data.weekActivity} variant="light" />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-xs text-muted-foreground">Today&apos;s Goal</p>
          <p className="text-sm font-semibold">
            {data.todayGoal.done} / {data.todayGoal.goal} min
          </p>
        </div>
        <ProgressRing percent={data.todayGoal.percent} size={32} strokeWidth={3}>
          <span className="text-[10px] font-medium">{data.todayGoal.percent}%</span>
        </ProgressRing>
      </div>

      {data.nextExam && (
        <div className="rounded-lg border p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            Next Exam
          </div>
          {data.nextExam.certName && (
            <p className="text-sm font-semibold">{data.nextExam.certName}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {data.nextExam.daysLeft >= 0 ? `in ${data.nextExam.daysLeft} Days` : "Passed"}
          </p>
        </div>
      )}
    </div>
  );
}
