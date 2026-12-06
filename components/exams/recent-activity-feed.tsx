import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, BookOpen, PencilLine } from "lucide-react";

interface ActivityItem {
  type: "exam" | "study";
  title: string;
  subtitle: string;
  timestamp: string;
  href: string;
}

function formatRelative(dateString: string) {
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${Math.round(diffHours)}h ago`;
  if (diffHours < 48) return "Yesterday";
  return new Date(dateString).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function RecentActivityFeed({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity yet — take an exam or study a topic.</p>
        ) : (
          <div className="space-y-3">
            {items.map((item, i) => (
              <Link
                key={i}
                href={item.href}
                className="flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  {item.type === "exam" ? (
                    <PencilLine className="h-3.5 w-3.5 text-primary" />
                  ) : item.title.startsWith("Completed") ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5 text-primary" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{formatRelative(item.timestamp)}</span>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
