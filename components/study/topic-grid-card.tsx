"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TopicRowData } from "@/components/study/topic-row";

interface TopicGridCardProps {
  topic: TopicRowData;
  chapterSlug: string;
  chapterOrder: number;
}

export function TopicGridCard({ topic, chapterSlug, chapterOrder }: TopicGridCardProps) {
  const isComplete = topic.status === "COMPLETED" || topic.status === "MASTERED";
  const isInProgress = topic.status === "IN_PROGRESS";
  const actionLabel = isComplete ? "Review" : isInProgress ? "Continue" : "Start";

  return (
    <Card className="transition-all hover:shadow-md hover:border-primary/50">
      <CardHeader className="space-y-3">
        <div className="flex items-center gap-3">
          {isComplete ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          ) : (
            <Circle
              className={cn(
                "h-5 w-5 shrink-0",
                isInProgress ? "text-primary" : "text-muted-foreground"
              )}
            />
          )}
          <div className="min-w-0">
            <CardTitle className="truncate text-base">
              {chapterOrder}.{topic.order} {topic.title}
            </CardTitle>
            {topic.durationMinutes > 0 && (
              <p className="text-sm text-muted-foreground">{topic.durationMinutes} min</p>
            )}
          </div>
        </div>
        <Button asChild size="sm" variant={isComplete ? "outline" : "default"} className="w-full">
          <Link href={`/study/${chapterSlug}/${topic.slug}`}>{actionLabel}</Link>
        </Button>
      </CardHeader>
    </Card>
  );
}
