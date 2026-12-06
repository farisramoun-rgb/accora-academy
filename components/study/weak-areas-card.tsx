import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Target } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WeakArea {
  topicId: string;
  chapterId: string;
  title: string;
  score: number;
  band: "red" | "orange" | "green";
}

const BAND_STYLES: Record<WeakArea["band"], { dot: string; bar: string }> = {
  red: { dot: "bg-red-500", bar: "bg-red-500" },
  orange: { dot: "bg-orange-500", bar: "bg-orange-500" },
  green: { dot: "bg-emerald-500", bar: "bg-emerald-500" },
};

export function WeakAreasCard({ areas }: { areas: WeakArea[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Weak Areas</CardTitle>
        <Target className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {areas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No weak areas yet — keep practicing to see insights here.
          </p>
        ) : (
          <div className="space-y-3">
            {areas.map((area) => {
              const style = BAND_STYLES[area.band];
              return (
                <div key={area.topicId} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 truncate">
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", style.dot)} />
                      <span className="truncate">{area.title}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">{Math.round(area.score)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted">
                    <div
                      className={cn("h-1.5 rounded-full", style.bar)}
                      style={{ width: `${Math.round(area.score)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
