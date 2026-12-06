"use client";

import { useState } from "react";
import { ChevronDown, BookOpen } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChapterAccordion, type ChapterData } from "@/components/study/chapter-accordion";
import { cn } from "@/lib/utils";

export interface BookData {
  id: string;
  title: string;
  order: number;
  chapters: ChapterData[];
}

interface BookAccordionProps {
  book: BookData;
  defaultOpen?: boolean;
  onToggleBookmark: (topicId: string) => void;
}

export function BookAccordion({ book, defaultOpen, onToggleBookmark }: BookAccordionProps) {
  const [open, setOpen] = useState(!!defaultOpen);

  if (book.chapters.every((c) => c.topics.length === 0)) return null;

  const completedCount = book.chapters.reduce((sum, c) => sum + c.completedCount, 0);
  const totalCount = book.chapters.reduce((sum, c) => sum + c.totalCount, 0);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-b last:border-b-0">
      <CollapsibleTrigger className="flex w-full items-center justify-between py-3 text-left">
        <span className="flex items-center gap-2 font-semibold">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          {book.order}. {book.title}
        </span>
        <span className="flex items-center gap-3 text-sm text-muted-foreground">
          {completedCount} / {totalCount} Topics
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-2 pl-2">
        {book.chapters.map((chapter, i) => (
          <ChapterAccordion
            key={chapter.id}
            chapter={chapter}
            defaultOpen={i === 0}
            onToggleBookmark={onToggleBookmark}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
