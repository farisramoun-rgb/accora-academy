import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { Bot, Target } from "lucide-react";
import type { AIInsightsPanel } from "@/services/ai-insights.service";

export function AIInsightsSection({ panel }: { panel: AIInsightsPanel | null }) {
  if (!panel) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="h-4 w-4" />
            AI Tutor Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Bot className="h-8 w-8 text-muted-foreground" />}
            title="No insights yet"
            description="Choose a certification in Settings > Billing to start getting personalized insights."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bot className="h-4 w-4" />
          AI Tutor Insights
        </CardTitle>
        <p className="text-sm text-muted-foreground">Based on your recent study data.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {panel.insights.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing urgent to flag right now — keep up the steady practice.
          </p>
        ) : (
          panel.insights.map((insight, i) => (
            <div key={i} className="flex gap-3 rounded-lg border p-3">
              <span className="text-lg leading-none">{insight.icon}</span>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium">{insight.headline}</p>
                {insight.details.map((d, j) => (
                  <p key={j} className="text-sm text-muted-foreground">
                    {d}
                  </p>
                ))}
                {insight.recommendation && (
                  <p className="text-sm font-medium text-primary">{insight.recommendation}</p>
                )}
              </div>
            </div>
          ))
        )}

        {panel.nextSessions.length > 0 && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Target className="h-4 w-4 text-primary" />
              Your next {panel.nextSessions.length} study session{panel.nextSessions.length === 1 ? "" : "s"} should focus on:
            </p>
            <ol className="space-y-1 text-sm">
              {panel.nextSessions.map((s, i) => (
                <li key={i} className="text-muted-foreground">
                  {i + 1}. {s.title} (Topic {s.reference}) — <span className="text-foreground">{s.reason}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
