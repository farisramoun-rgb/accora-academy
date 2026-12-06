"use client";

import { Button } from "@/components/ui/button";
import { Lightbulb, BookOpen, FileText, Sparkles } from "lucide-react";

interface SuggestionsProps {
  onSelect: (suggestion: string) => void;
}

const suggestions = [
  {
    icon: Lightbulb,
    label: "Explain",
    message: "Explain the difference between FIFO and LIFO inventory valuation methods",
  },
  {
    icon: BookOpen,
    label: "Study",
    message: "What are the key concepts I should know for the FAR exam?",
  },
  {
    icon: FileText,
    label: "Practice",
    message: "Give me 5 practice questions on balance sheet analysis",
  },
  {
    icon: Sparkles,
    label: "Summarize",
    message: "Summarize the main principles of accrual accounting",
  },
];

export function Suggestions({ onSelect }: SuggestionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion.label}
          variant="outline"
          size="sm"
          onClick={() => onSelect(suggestion.message)}
          className="h-auto py-2"
        >
          <suggestion.icon className="mr-2 h-4 w-4" aria-hidden="true" />
          {suggestion.label}
        </Button>
      ))}
    </div>
  );
}
