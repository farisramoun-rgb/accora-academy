import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FilePlus2, Target, RotateCcw, PencilRuler, ArrowRight } from "lucide-react";

interface ExamQuickActionsProps {
  weakTopicIds: string[];
  reviewHref: string | null;
}

export function ExamQuickActions({ weakTopicIds, reviewHref }: ExamQuickActionsProps) {
  const practiceHref =
    weakTopicIds.length > 0
      ? `/exams/generate?type=PRACTICE&topics=${weakTopicIds.join(",")}`
      : "/exams/generate?type=PRACTICE";

  const actions = [
    {
      icon: FilePlus2,
      title: "Start New Mock Exam",
      description: "Simulate real exam environment",
      href: "/exams/templates?type=MOCK",
    },
    {
      icon: Target,
      title: "Practice Weak Topics",
      description: "Focus on your weak areas",
      href: practiceHref,
    },
    {
      icon: RotateCcw,
      title: "Review Wrong Answers",
      description: "Improve from your mistakes",
      href: reviewHref,
    },
    {
      icon: PencilRuler,
      title: "Create Custom Exam",
      description: "Design your own practice exam",
      href: "/exams/templates?type=CUSTOM",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {actions.map((action) =>
          action.href ? (
            <Link
              key={action.title}
              href={action.href}
              className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm transition-colors hover:bg-muted/50"
            >
              <div className="flex items-center gap-2">
                <action.icon className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium">{action.title}</p>
                  <p className="text-xs text-muted-foreground">{action.description}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : (
            <div
              key={action.title}
              className="flex items-center gap-2 rounded-lg border p-2.5 text-sm opacity-50"
            >
              <action.icon className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">{action.title}</p>
                <p className="text-xs text-muted-foreground">No failed attempts yet</p>
              </div>
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}
