import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/study/progress-ring";
import { Play } from "lucide-react";

interface ProgressOverviewCardProps {
  certName: string;
  stats: {
    topicsCompleted: number;
    totalTopics: number;
    studyTimeMinutes: number;
    avgScore: number;
    topicsMastered: number;
    overallProgressPercent: number;
  };
  continueHref: string;
}

export function ProgressOverviewCard({ certName, stats, continueHref }: ProgressOverviewCardProps) {
  const studyHours = Math.floor(stats.studyTimeMinutes / 60);
  const studyMinutesRemainder = stats.studyTimeMinutes % 60;

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
        <ProgressRing percent={stats.overallProgressPercent} size={88} strokeWidth={7}>
          <span className="text-xl font-bold">{stats.overallProgressPercent}%</span>
        </ProgressRing>

        <div className="flex-1">
          <h3 className="text-lg font-semibold">{certName} Progress</h3>
          <Progress value={stats.overallProgressPercent} className="my-3 h-2" />
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Topics Completed</p>
              <p className="font-medium">
                {stats.topicsCompleted} / {stats.totalTopics}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Study Time</p>
              <p className="font-medium">
                {studyHours}h {studyMinutesRemainder}m
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Avg. Score</p>
              <p className="font-medium">{stats.avgScore}%</p>
            </div>
            <div>
              <p className="text-muted-foreground">Topics Mastered</p>
              <p className="font-medium">{stats.topicsMastered}</p>
            </div>
          </div>
        </div>

        <Button asChild>
          <Link href={continueHref}>
            <Play className="h-4 w-4" />
            Continue Studying
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
