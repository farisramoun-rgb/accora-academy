import type { ReactNode } from "react";
import { FileText } from "lucide-react";

interface ExamHeaderProps {
  title: string;
  questionCount: number;
  currentQuestion: number;
  timer?: ReactNode;
}

export function ExamHeader({
  title,
  questionCount,
  currentQuestion,
  timer,
}: ExamHeaderProps) {
  return (
    <div className="flex items-center justify-between border-b bg-card p-4">
      <div className="flex items-center gap-3">
        <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            Question {currentQuestion} of {questionCount}
          </p>
        </div>
      </div>

      {timer}
    </div>
  );
}
