import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessagesSquare, HelpCircle, Target } from "lucide-react";

interface StudyInsightsProps {
  topicsDiscussed: number;
  questionsAsked: number;
  practiceAccuracy: number | null;
}

export function StudyInsights({ topicsDiscussed, questionsAsked, practiceAccuracy }: StudyInsightsProps) {
  const rows = [
    { icon: MessagesSquare, label: "Topics Discussed", value: `${topicsDiscussed} this week` },
    { icon: HelpCircle, label: "Questions Asked", value: `${questionsAsked} this week` },
    {
      icon: Target,
      label: "Accuracy in Practice",
      value: practiceAccuracy !== null ? `${practiceAccuracy}% average` : "No data yet",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Study Insights</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <row.icon className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">{row.label}</p>
              <p className="text-xs text-muted-foreground">{row.value}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
