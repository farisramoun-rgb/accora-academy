"use client";

import Link from "next/link";
import { CheckCircle2, Circle, MoreVertical, Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProgressRing } from "@/components/study/progress-ring";
import { cn } from "@/lib/utils";

export interface TopicRowData {
  id: string;
  slug: string;
  title: string;
  order: number;
  durationMinutes: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "MASTERED";
  score: number | null;
}

interface TopicRowProps {
  topic: TopicRowData;
  chapterSlug: string;
  chapterOrder: number;
  onToggleBookmark: (topicId: string) => void;
}

const STATUS_PERCENT: Record<TopicRowData["status"], number> = {
  NOT_STARTED: 0,
  IN_PROGRESS: 50,
  COMPLETED: 100,
  MASTERED: 100,
};

export function TopicRow({ topic, chapterSlug, chapterOrder, onToggleBookmark }: TopicRowProps) {
  const percent = STATUS_PERCENT[topic.status];
  const isComplete = topic.status === "COMPLETED" || topic.status === "MASTERED";
  const actionLabel = isComplete ? "Review" : topic.status === "IN_PROGRESS" ? "Continue" : "Start";

  return (
    <div className="flex items-center gap-4 rounded-lg px-3 py-3 hover:bg-muted/50">
      <span className="w-10 shrink-0 text-sm text-muted-foreground">
        {chapterOrder}.{topic.order}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{topic.title}</p>
        {topic.durationMinutes > 0 && (
          <p className="text-xs text-muted-foreground">{topic.durationMinutes} min</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 text-sm">
        {isComplete ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
        ) : (
          <ProgressRing percent={percent} size={22} strokeWidth={3}>
            {percent === 0 && <Circle className="h-2 w-2 fill-muted-foreground text-muted-foreground" />}
          </ProgressRing>
        )}
        <span className={cn("w-9 text-muted-foreground", isComplete && "text-emerald-600")}>
          {percent}%
        </span>
      </div>

      <Button asChild size="sm" variant={isComplete ? "outline" : "default"} className="w-24 shrink-0">
        <Link href={`/study/${chapterSlug}/${topic.slug}`}>{actionLabel}</Link>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onToggleBookmark(topic.id)}>
            <Bookmark className="h-4 w-4" />
            Bookmark
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
