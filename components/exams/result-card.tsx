import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, X, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResultCardProps {
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctAnswers: number;
  timeTaken?: number;
}

export function ResultCard({
  score,
  passed,
  passingScore,
  totalQuestions,
  correctAnswers,
  timeTaken,
}: ResultCardProps) {
  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto">
          {passed ? (
            <Trophy className="h-16 w-16 text-yellow-500" aria-hidden="true" />
          ) : (
            <X className="h-16 w-16 text-destructive" aria-hidden="true" />
          )}
        </div>
        <CardTitle className="text-2xl">
          {passed ? "Congratulations!" : "Keep Practicing!"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center">
          <div
            className={cn(
              "text-6xl font-bold",
              passed ? "text-green-500" : "text-destructive"
            )}
          >
            {Math.round(score)}%
          </div>
          <p className="mt-2 text-muted-foreground">
            {passed ? "You passed!" : `You needed ${passingScore}% to pass`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="rounded-lg bg-muted p-4">
            <div className="text-2xl font-bold tabular-nums">{correctAnswers}/{totalQuestions}</div>
            <p className="text-sm text-muted-foreground">Correct Answers</p>
          </div>
          {timeTaken && (
            <div className="rounded-lg bg-muted p-4">
              <div className="text-2xl font-bold tabular-nums">
                {Math.floor(timeTaken / 60)}m {timeTaken % 60}s
              </div>
              <p className="text-sm text-muted-foreground">Time Taken</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
