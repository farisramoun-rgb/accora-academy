"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface SubmitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: () => void;
  answeredCount: number;
  totalCount: number;
  timeTaken?: string;
  isSubmitting?: boolean;
}

export function SubmitDialog({
  open,
  onOpenChange,
  onSubmit,
  answeredCount,
  totalCount,
  timeTaken,
  isSubmitting = false,
}: SubmitDialogProps) {
  const unansweredCount = totalCount - answeredCount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Submit Exam?</DialogTitle>
          <DialogDescription>
            {unansweredCount > 0 ? (
              <span>
                You have <strong>{unansweredCount}</strong> unanswered question(s).
                Are you sure you want to submit?
              </span>
            ) : (
              <span>You have answered all questions. Ready to submit?</span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Questions answered:</span>
            <span>{answeredCount} / {totalCount}</span>
          </div>
          {timeTaken && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Time taken:</span>
              <span>{timeTaken}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Continue Exam
          </Button>
          <Button onClick={onSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
