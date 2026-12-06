"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { QuestionCard } from "@/components/exams/question-card";
import { AnswerOption } from "@/components/exams/answer-option";
import type { BankQuestion } from "@/types/question-bank";

interface QuestionPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  question: BankQuestion | null;
}

export function QuestionPreviewDialog({ open, onOpenChange, question }: QuestionPreviewDialogProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  function handleClose(next: boolean) {
    if (!next) {
      setSelected(null);
      setRevealed(false);
    }
    onOpenChange(next);
  }

  if (!question) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Student Preview
            <Badge variant="outline">{question.type}</Badge>
            <Badge variant="secondary">{question.difficulty}</Badge>
          </DialogTitle>
          <DialogDescription>This is exactly how the question renders to students.</DialogDescription>
        </DialogHeader>

        {question.type === "MCQ" ? (
          <QuestionCard question={question.question} questionNumber={1} totalQuestions={1}>
            {(question.options ?? []).map((option, i) => (
              <AnswerOption
                key={i}
                option={option}
                label={String.fromCharCode(65 + i)}
                isSelected={selected === option}
                isCorrect={option === question.correctAnswer}
                isRevealed={revealed}
                onSelect={() => {
                  setSelected(option);
                  setRevealed(true);
                }}
              />
            ))}
            {revealed && question.explanation && (
              <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">{question.explanation}</p>
            )}
          </QuestionCard>
        ) : (
          <div className="space-y-4">
            {question.tbsScenario && (
              <div className="rounded-lg border bg-muted/30 p-4 text-sm">{question.tbsScenario}</div>
            )}
            {(question.tbsTasks ?? []).map((task, i) => (
              <div key={i} className="rounded-lg border p-4">
                <p className="text-sm font-medium">
                  Task {i + 1}: {task.prompt}
                </p>
                <details className="mt-2 text-sm text-muted-foreground">
                  <summary className="cursor-pointer text-primary">Show answer</summary>
                  <p className="mt-1">
                    <span className="font-medium">Answer:</span> {task.answer}
                  </p>
                  {task.explanation && <p className="mt-1">{task.explanation}</p>}
                </details>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
