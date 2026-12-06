import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronRight, Circle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface TopicCardProps {
  topic: {
    id: string;
    slug: string;
    title: string;
    lessons: { id: string }[];
    progress?: {
      status: string;
    } | null;
  };
  chapterSlug: string;
}

export function TopicCard({ topic, chapterSlug }: TopicCardProps) {
  const isCompleted = topic.progress?.status === "COMPLETED" || topic.progress?.status === "MASTERED";
  const isInProgress = topic.progress?.status === "IN_PROGRESS";

  return (
    <Link href={`/study/${chapterSlug}/${topic.slug}`}>
      <Card className="transition-all hover:shadow-md hover:border-primary/50 cursor-pointer">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isCompleted ? (
                <CheckCircle2 className="h-5 w-5 text-green-500" aria-label="Completed" />
              ) : (
                <Circle
                  aria-label={isInProgress ? "In progress" : "Not started"}
                  className={cn(
                    "h-5 w-5",
                    isInProgress ? "text-yellow-500" : "text-muted-foreground"
                  )}
                />
              )}
              <div>
                <CardTitle className="text-base">{topic.title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {topic.lessons.length} lessons
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
