"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ProgressRing } from "@/components/study/progress-ring";
import { CalendarClock, Pencil } from "lucide-react";

export interface StudyPlanData {
  dailyGoal: number;
  dailyDone: number;
  dailyPercent: number;
  weeklyGoal: number;
  weeklyDone: number;
  weeklyPercent: number;
  targetExamDate: string | null;
  daysLeft: number | null;
}

interface StudyPlanCardProps {
  plan: StudyPlanData;
  onSave: (data: { dailyGoal: number; weeklyGoal: number; targetExamDate: string | null }) => Promise<void>;
}

export function StudyPlanCard({ plan, onSave }: StudyPlanCardProps) {
  const [open, setOpen] = useState(false);
  const [dailyGoal, setDailyGoal] = useState(String(plan.dailyGoal));
  const [weeklyGoal, setWeeklyGoal] = useState(String(plan.weeklyGoal));
  const [targetExamDate, setTargetExamDate] = useState(
    plan.targetExamDate ? plan.targetExamDate.slice(0, 10) : ""
  );
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    await onSave({
      dailyGoal: Number(dailyGoal) || 30,
      weeklyGoal: Number(weeklyGoal) || 5,
      targetExamDate: targetExamDate || null,
    });
    setSaving(false);
    setOpen(false);
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Study Plan</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button variant="link" size="sm" className="h-auto p-0" />}>
            <Pencil className="h-3.5 w-3.5" />
            Edit Plan
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Study Plan</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="dailyGoal">Daily Goal (minutes)</Label>
                <Input
                  id="dailyGoal"
                  type="number"
                  min={5}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="weeklyGoal">Weekly Goal (topics)</Label>
                <Input
                  id="weeklyGoal"
                  type="number"
                  min={1}
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="targetExamDate">Target Exam Date</Label>
                <Input
                  id="targetExamDate"
                  type="date"
                  value={targetExamDate}
                  onChange={(e) => setTargetExamDate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Daily Goal</p>
            <p className="font-semibold">{plan.dailyGoal} min</p>
          </div>
          <ProgressRing percent={plan.dailyPercent} size={40} strokeWidth={4}>
            <span className="text-xs font-medium">{plan.dailyPercent}%</span>
          </ProgressRing>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Weekly Goal</p>
            <p className="font-semibold">
              {plan.weeklyDone} of {plan.weeklyGoal} topics
            </p>
          </div>
          <ProgressRing percent={plan.weeklyPercent} size={40} strokeWidth={4}>
            <span className="text-xs font-medium">{plan.weeklyPercent}%</span>
          </ProgressRing>
        </div>

        {plan.targetExamDate ? (
          <div className="flex items-center justify-between border-t pt-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Target Exam Date</p>
                <p className="font-medium">
                  {new Date(plan.targetExamDate).toLocaleDateString(undefined, {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>
            {plan.daysLeft !== null && (
              <span className="text-sm text-muted-foreground">
                {plan.daysLeft >= 0 ? `${plan.daysLeft} Days Left` : "Passed"}
              </span>
            )}
          </div>
        ) : (
          <p className="border-t pt-3 text-sm text-muted-foreground">
            Set a target exam date to track your countdown.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
