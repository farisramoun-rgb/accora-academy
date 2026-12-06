"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Flame } from "lucide-react";
import { WeekActivityStrip } from "@/components/dashboard/week-activity-strip";

interface StreakProps {
  currentStreak: number;
  longestStreak: number;
  weekActivity?: { label: string; date: string; active: boolean; isToday: boolean }[];
  onCheckIn?: () => Promise<void> | void;
}

export function Streak({ currentStreak, longestStreak, weekActivity, onCheckIn }: StreakProps) {
  const [submitting, setSubmitting] = useState(false);
  // Real state, not a local flag — reflects today's actual checked-in status (via login or a
  // prior check-in) so a page refresh shows the right thing, not just "since I last clicked".
  const checkedInToday = !!weekActivity?.find((d) => d.isToday)?.active;

  async function handleCheckIn() {
    if (!onCheckIn || submitting || checkedInToday) return;
    setSubmitting(true);
    try {
      await onCheckIn();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="bg-gradient-to-br from-primary to-accent text-primary-foreground">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <Flame className="h-8 w-8 text-primary-foreground" />
          <div>
            <p className="text-3xl font-bold">{currentStreak}</p>
            <p className="text-sm opacity-90">day streak</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-sm opacity-90">Best: {longestStreak} days</p>
          </div>
        </div>
        {weekActivity && weekActivity.length > 0 && (
          <div className="mt-4 border-t border-primary-foreground/20 pt-4">
            <WeekActivityStrip
              days={weekActivity}
              variant="light"
              onTodayClick={onCheckIn && !checkedInToday && !submitting ? handleCheckIn : undefined}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
