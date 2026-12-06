"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavigationProps {
  questionIds: string[];
  currentQuestion: number;
  answers: Record<string, string>;
  onSelect: (index: number) => void;
}

export function Navigation({
  questionIds,
  currentQuestion,
  answers,
  onSelect,
}: NavigationProps) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="mb-3 font-semibold text-sm">Question Navigator</h3>
      <div className="grid grid-cols-5 gap-2">
        {questionIds.map((questionId, index) => {
          const isAnswered = !!answers[questionId];
          const isCurrent = index === currentQuestion;

          return (
            <Button
              key={questionId}
              variant={isCurrent ? "default" : isAnswered ? "secondary" : "outline"}
              size="icon"
              aria-label={`Question ${index + 1}${isCurrent ? ", current" : isAnswered ? ", answered" : ", unanswered"}`}
              aria-current={isCurrent ? "true" : undefined}
              className={cn(
                "h-10 w-10 tabular-nums",
                isAnswered && !isCurrent && "bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900 dark:text-green-300"
              )}
              onClick={() => onSelect(index)}
            >
              {index + 1}
            </Button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded bg-green-100 dark:bg-green-900" aria-hidden="true" />
          <span>Answered</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="h-3 w-3 rounded border" aria-hidden="true" />
          <span>Unanswered</span>
        </div>
      </div>
    </div>
  );
}
