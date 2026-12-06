import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Video, BookOpen, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface LessonCardProps {
  lesson: {
    id: string;
    title: string;
    type: string;
    duration?: number | null;
  };
  isActive?: boolean;
  onClick?: () => void;
}

const typeIcons = {
  TEXT: FileText,
  VIDEO: Video,
  PDF: BookOpen,
  INTERACTIVE: PlayCircle,
};

export function LessonCard({ lesson, isActive, onClick }: LessonCardProps) {
  const Icon = typeIcons[lesson.type as keyof typeof typeIcons] || FileText;

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left",
        "transition-colors hover:bg-muted rounded-lg p-3",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isActive && "bg-primary/10 border border-primary/20"
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "rounded-lg p-2",
            isActive ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium">{lesson.title}</p>
          {lesson.duration && (
            <p className="text-xs text-muted-foreground">
              {Math.ceil(lesson.duration / 60)} min
            </p>
          )}
        </div>
      </div>
    </button>
  );
}
