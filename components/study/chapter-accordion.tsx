"use client";

import { useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TopicRow, type TopicRowData } from "@/components/study/topic-row";
import { cn } from "@/lib/utils";

export interface ChapterData {
  id: string;
  slug: string;
  title: string;
  order: number;
  topics: TopicRowData[];
  completedCount: number;
  totalCount: number;
  isLocked?: boolean;
  prerequisiteTitle?: string | null;
  unlockThreshold?: number | null;
  currentPrerequisitePercent?: number | null;
}

interface ChapterAccordionProps {
  chapter: ChapterData;
  defaultOpen?: boolean;
  onToggleBookmark: (topicId: string) => void;
}

export function ChapterAccordion({ chapter, defaultOpen, onToggleBookmark }: ChapterAccordionProps) {
  const [open, setOpen] = useState(!!defaultOpen && !chapter.isLocked);

  if (chapter.topics.length === 0) return null;

  return (
    <Collapsible
      open={open}
      onOpenChange={(v) => !chapter.isLocked && setOpen(v)}
      className="border-b last:border-b-0"
    >
      <CollapsibleTrigger
        className={cn("flex w-full items-center justify-between py-3 text-left", chapter.isLocked && "cursor-not-allowed")}
        disabled={chapter.isLocked}
      >
        <span className={cn("flex items-center gap-2 font-medium", chapter.isLocked && "text-muted-foreground")}>
          {chapter.isLocked && <Lock className="h-3.5 w-3.5" />}
          {chapter.order}. {chapter.title}
        </span>
        <span className="flex items-center gap-3 text-sm text-muted-foreground">
          {chapter.isLocked
            ? `Locked · needs ${chapter.unlockThreshold}% on ${chapter.prerequisiteTitle}`
            : `${chapter.completedCount} / ${chapter.totalCount} Topics`}
          {!chapter.isLocked && (
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          )}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-2">
        <div className="space-y-1">
          {chapter.topics.map((topic) => (
            <TopicRow
              key={topic.id}
              topic={topic}
              chapterSlug={chapter.slug}
              chapterOrder={chapter.order}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
