import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface QuestionCardProps {
  question: string;
  questionNumber: number;
  totalQuestions: number;
  children: React.ReactNode;
}

export function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  children,
}: QuestionCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            Q{questionNumber}
          </span>
          <span>of {totalQuestions}</span>
        </div>
        <CardTitle className="text-lg leading-relaxed">{question}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}
