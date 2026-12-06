"use client";

import { cn } from "@/lib/utils";
import { Check, X } from "lucide-react";

interface AnswerOptionProps {
  option: string;
  label: string;
  isSelected?: boolean;
  isCorrect?: boolean;
  isRevealed?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export function AnswerOption({
  option,
  label,
  isSelected,
  isCorrect,
  isRevealed,
  disabled,
  onSelect,
}: AnswerOptionProps) {
  return (
    <button
      onClick={onSelect}
      disabled={disabled || isRevealed}
      className={cn(
        "w-full rounded-lg border p-4 text-left transition-colors",
        "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSelected && !isRevealed && "border-primary bg-primary/5",
        isRevealed && isCorrect && "border-green-500 bg-green-500/10",
        isRevealed && isSelected && !isCorrect && "border-destructive bg-destructive/10",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium",
            isSelected && !isRevealed && "border-primary bg-primary text-primary-foreground",
            isRevealed && isCorrect && "border-green-500 bg-green-500 text-white",
            isRevealed && isSelected && !isCorrect && "border-destructive bg-destructive text-white"
          )}
        >
          {isRevealed && isCorrect ? (
            <Check className="h-4 w-4" aria-label="Correct answer" />
          ) : isRevealed && isSelected && !isCorrect ? (
            <X className="h-4 w-4" aria-label="Incorrect answer" />
          ) : (
            label
          )}
        </span>
        <span className="flex-1 text-sm">{option}</span>
      </div>
    </button>
  );
}
