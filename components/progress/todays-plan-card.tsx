import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PartyPopper, CalendarClock, PlayCircle } from "lucide-react";
import type { TodaysPlan } from "@/services/study-plan.service";

export function TodaysPlanCard({ plan }: { plan: TodaysPlan | null }) {
  if (!plan) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Today&apos;s Study Plan</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<CalendarClock className="h-8 w-8 text-muted-foreground" />}
            title="No plan yet"
            description="Choose a certification in Settings > Billing to get a personalized study plan."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Today&apos;s Study Plan</CardTitle>
        {plan.examDaysLeft !== null && (
          <span className="text-xs text-muted-foreground">Exam in: {plan.examDaysLeft} days</span>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {plan.tasks.length === 0 ? (
          <EmptyState
            icon={<PartyPopper className="h-8 w-8 text-muted-foreground" />}
            title="You're all caught up!"
            description="Nothing urgent right now — check back tomorrow or explore Practice Exams."
          />
        ) : (
          <>
            <div className="divide-y">
              {plan.tasks.map((task, i) => (
                <Link
                  key={i}
                  href={task.href}
                  className="flex items-center gap-3 py-2.5 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="w-16 shrink-0 text-xs font-medium text-muted-foreground">Priority {i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {task.title}
                    {task.reference && <span className="ml-1 text-muted-foreground">({task.reference})</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{task.minutes} min</span>
                  {task.label && (
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {task.label}
                    </span>
                  )}
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between border-t pt-3">
              <p className="text-sm font-medium">Total today: {plan.totalMinutes} min</p>
              <Button asChild size="sm">
                <Link href={plan.tasks[0].href}>
                  <PlayCircle className="h-4 w-4" />
                  Start Today&apos;s Plan
                </Link>
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
