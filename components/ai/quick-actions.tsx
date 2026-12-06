import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Zap, BookOpenCheck, PencilLine, FileText, Lightbulb, CalendarRange } from "lucide-react";
import { ChevronRight } from "lucide-react";

export interface QuickActionItem {
  icon: typeof BookOpenCheck;
  label: string;
  description: string;
  prompt: string;
}

export const AI_QUICK_ACTIONS: QuickActionItem[] = [
  {
    icon: BookOpenCheck,
    label: "Explain a Topic",
    description: "Get a detailed explanation",
    prompt: "Explain an accounting topic I'm studying in detail.",
  },
  {
    icon: PencilLine,
    label: "Solve a Practice Problem",
    description: "Step-by-step solution",
    prompt: "Give me a practice problem with a step-by-step solution.",
  },
  {
    icon: FileText,
    label: "Generate Summary",
    description: "Summarize any topic",
    prompt: "Summarize the key concepts I should know for the FAR exam.",
  },
  {
    icon: Lightbulb,
    label: "Create Mnemonic",
    description: "Make it easy to remember",
    prompt: "Give me a memorable mnemonic for an accounting concept.",
  },
  {
    icon: CalendarRange,
    label: "Study Plan",
    description: "Get a personalized plan",
    prompt: "Help me build a study plan for this week.",
  },
];

interface QuickActionsProps {
  onSelect: (prompt: string) => void;
}

export function QuickActions({ onSelect }: QuickActionsProps) {
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0">
        <Zap className="h-4 w-4 text-primary" />
        <CardTitle className="text-base">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {AI_QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            onClick={() => onSelect(action.prompt)}
            className="flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-sm transition-colors hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <action.icon className="h-4 w-4 text-primary" />
              <div>
                <p className="font-medium">{action.label}</p>
                <p className="text-xs text-muted-foreground">{action.description}</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
