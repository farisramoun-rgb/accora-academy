import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, Clock, FileText, Target, BookOpen, Flame } from "lucide-react";
import type { UserStats } from "@/types/user";

interface StatisticsProps {
  stats: UserStats;
}

export function Statistics({ stats }: StatisticsProps) {
  const statItems = [
    {
      icon: Clock,
      label: "Study Time",
      value: `${stats.totalStudyTime}h`,
      description: "Total hours studied",
    },
    {
      icon: Target,
      label: "Topics Completed",
      value: `${stats.topicsCompleted}/${stats.totalTopics}`,
      description: "Topics mastered",
    },
    {
      icon: FileText,
      label: "Exams Taken",
      value: stats.examsTaken,
      description: "Practice exams completed",
    },
    {
      icon: BarChart3,
      label: "Average Score",
      value: `${stats.averageScore}%`,
      description: "Across all exams",
    },
    {
      icon: Flame,
      label: "Current Streak",
      value: `${stats.currentStreak} days`,
      description: "Keep it going!",
    },
    {
      icon: BookOpen,
      label: "Cards Reviewed",
      value: stats.flashcardsReviewed,
      description: "Flashcards studied",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {statItems.map((stat) => (
        <Card key={stat.label}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <stat.icon className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
