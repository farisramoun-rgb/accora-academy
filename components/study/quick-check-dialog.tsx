"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuickCheckQuestion } from "@/types/topic-content";

interface QuickCheckDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questions: QuickCheckQuestion[];
  topicId: string;
}

export function QuickCheckDialog({ open, onOpenChange, questions, topicId }: QuickCheckDialogProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const question = questions[index];
  const isLast = index === questions.length - 1;
  const finished = index >= questions.length;

  function handleCheck() {
    if (selected === null) return;
    setRevealed(true);
    if (selected === question.correctIndex) setCorrectCount((c) => c + 1);
  }

  function handleNext() {
    const wasLast = isLast;
    const finalCorrect = correctCount;
    setSelected(null);
    setRevealed(false);
    setIndex((i) => i + 1);

    if (wasLast) {
      fetch("/api/study/quick-check-result", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId, correctCount: finalCorrect, totalCount: questions.length }),
      }).catch(() => {});
    }
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setIndex(0);
      setSelected(null);
      setRevealed(false);
      setCorrectCount(0);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        {finished ? (
          <>
            <DialogHeader>
              <DialogTitle>Quick Check Complete</DialogTitle>
              <DialogDescription>
                You scored {correctCount} out of {questions.length}.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={() => handleClose(false)}>Close</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                Question {index + 1} of {questions.length}
              </DialogTitle>
              <DialogDescription>{question.question}</DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              {question.options.map((option, i) => {
                const isCorrect = i === question.correctIndex;
                const isSelected = i === selected;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={revealed}
                    onClick={() => setSelected(i)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm transition-colors",
                      !revealed && isSelected && "border-primary bg-primary/5",
                      !revealed && !isSelected && "hover:bg-muted/50",
                      revealed && isCorrect && "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30",
                      revealed && isSelected && !isCorrect && "border-destructive bg-destructive/10"
                    )}
                  >
                    {option}
                    {revealed && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                    {revealed && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-destructive" />
                    )}
                  </button>
                );
              })}
            </div>

            {revealed && question.explanation && (
              <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                {question.explanation}
              </p>
            )}

            <DialogFooter>
              {revealed ? (
                <Button onClick={handleNext}>{isLast ? "Finish" : "Next Question"}</Button>
              ) : (
                <Button onClick={handleCheck} disabled={selected === null}>
                  Check Answer
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
