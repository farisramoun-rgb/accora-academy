"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { Target, TrendingUp, Clock, Gauge, ChevronDown, BookOpenCheck } from "lucide-react";
import type { ExamReadiness, SectionBand } from "@/services/exam-readiness.service";

const BAND_STYLES: Record<SectionBand, { bar: string; text: string; icon: string; label: string }> = {
  ready: { bar: "bg-emerald-500", text: "text-emerald-600", icon: "✅", label: "Ready" },
  needsWork: { bar: "bg-orange-500", text: "text-orange-600", icon: "⚠️", label: "Needs work" },
  weak: { bar: "bg-red-400", text: "text-red-500", icon: "❌", label: "Weak" },
  critical: { bar: "bg-red-600", text: "text-red-700 dark:text-red-500", icon: "❌", label: "Critical" },
};

function MetricTile({
  icon: Icon,
  label,
  value,
  sublabel,
  valueClassName,
}: {
  icon: typeof Target;
  label: string;
  value: string;
  sublabel?: string;
  valueClassName?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
        <p className={cn("mt-1 text-2xl font-bold leading-tight", valueClassName)}>{value}</p>
        {sublabel && <p className="text-xs text-muted-foreground">{sublabel}</p>}
      </CardContent>
    </Card>
  );
}

export function ExamReadinessSection({ readiness }: { readiness: ExamReadiness | null }) {
  const [showFormula, setShowFormula] = useState(false);

  if (!readiness) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Exam Readiness</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Target className="h-8 w-8 text-muted-foreground" />}
            title="No readiness data yet"
            description="Choose a certification in Settings > Billing to start tracking your exam readiness."
          />
        </CardContent>
      </Card>
    );
  }

  const passed = readiness.predictedScore >= readiness.passingScore;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Exam Readiness</h2>
        <p className="text-sm text-muted-foreground">Am I ready to pass?</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          icon={Gauge}
          label="Predicted Score"
          value={`${readiness.predictedScore}%`}
          sublabel={`Passing = ${readiness.passingScore}%`}
          valueClassName={passed ? "text-emerald-600" : "text-orange-600"}
        />
        <MetricTile
          icon={Target}
          label="Predicted Result"
          value={passed ? "✅ On Track" : "⚠️ Close"}
          sublabel={!passed ? readiness.predictedResult.replace(/^Close — /, "") : undefined}
        />
        <MetricTile
          icon={Clock}
          label="Time to Ready"
          value={readiness.daysToReady !== null ? `~${readiness.daysToReady}d` : "N/A"}
          sublabel={readiness.daysToReady !== null ? "at current pace" : "keep studying to see this"}
        />
        <MetricTile icon={TrendingUp} label="Confidence Level" value={readiness.confidenceLevel} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Readiness by Section</CardTitle>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <BookOpenCheck className="h-3.5 w-3.5" />
            {readiness.blueprintCoveragePercent}% blueprint coverage
          </span>
        </CardHeader>
        <CardContent className="space-y-3">
          {readiness.sections.map((section) => {
            const style = BAND_STYLES[section.band];
            return (
              <div key={section.chapterId} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="truncate">{section.title}</span>
                  <span className={cn("shrink-0 font-medium", style.text)}>
                    {section.score}% {style.icon} {style.label}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div className={cn("h-2 rounded-full", style.bar)} style={{ width: `${section.score}%` }} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <button
        onClick={() => setShowFormula((v) => !v)}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showFormula && "rotate-180")} />
        How is the Readiness Score calculated?
      </button>
      {showFormula && (
        <Card>
          <CardContent className="space-y-1 p-4 text-xs text-muted-foreground">
            <p className="font-mono">Readiness Score =</p>
            <p className="font-mono">&nbsp;&nbsp;(Topic completion % × 0.25)</p>
            <p className="font-mono">&nbsp;&nbsp;+ (Practice accuracy % × 0.40)</p>
            <p className="font-mono">&nbsp;&nbsp;+ (Mock exam score % × 0.35)</p>
            <p className="mt-2">
              Weighted by exam blueprint weight per topic — high-weight topics contribute more to the score.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
