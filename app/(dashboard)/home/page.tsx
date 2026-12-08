"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { Streak } from "@/components/progress/streak";
import { Statistics } from "@/components/progress/statistics";
import { Achievements } from "@/components/progress/achievements";
import { Loading } from "@/components/shared/loading";
import Link from "next/link";
import { BookOpen, FileText, Bot, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import type { UserStats, Achievement } from "@/types/user";
import { getDashboardData, invalidateDashboardData } from "@/lib/dashboard-client";

interface WeekActivityDay {
  label: string;
  date: string;
  active: boolean;
  isToday: boolean;
}

export default function HomePage() {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [weekActivity, setWeekActivity] = useState<WeekActivityDay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getDashboardData();
        if (!data) return;
        setStats(data.stats);
        setAchievements(data.achievements);
        setWeekActivity(data.weekActivity ?? []);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  async function handleCheckIn() {
    try {
      const res = await fetch("/api/dashboard/checkin", { method: "POST" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      invalidateDashboardData();
      setStats((prev) => (prev ? { ...prev, currentStreak: data.currentStreak, longestStreak: data.longestStreak } : prev));
      setWeekActivity(data.weekActivity ?? []);
    } catch {
      toast.error("Couldn't check in right now — try again in a moment.");
    }
  }

  if (loading) {
    return <Loading size="lg" className="min-h-[50vh]" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Welcome back! Here's your study overview."
      />

      {stats && (
        <Streak
          currentStreak={stats.currentStreak}
          longestStreak={stats.longestStreak}
          weekActivity={weekActivity}
          onCheckIn={handleCheckIn}
        />
      )}

      {stats && <Statistics stats={stats} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/study">
                <BookOpen className="mr-2 h-4 w-4" />
                Continue Studying
                <ArrowRight className="ml-auto h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/ai">
                <Bot className="mr-2 h-4 w-4" />
                Ask AI Tutor
                <ArrowRight className="ml-auto h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/exams">
                <FileText className="mr-2 h-4 w-4" />
                Take a Practice Exam
                <ArrowRight className="ml-auto h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Achievements achievements={achievements} />
      </div>
    </div>
  );
}
