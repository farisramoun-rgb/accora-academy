import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatSessionSummary } from "@/types/chat";

interface RecentChatsProps {
  sessions: ChatSessionSummary[];
  activeSessionId?: string;
  onSelect: (id: string) => void;
  onViewAll?: () => void;
}

function formatRelative(dateString: string) {
  const date = new Date(dateString);
  const diffMs = Date.now() - date.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 24) return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (diffHours < 48) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function RecentChats({ sessions, activeSessionId, onSelect, onViewAll }: RecentChatsProps) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Recent Chats</CardTitle>
        {onViewAll && sessions.length > 0 && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={onViewAll}>
            View All
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Your conversations will show up here.</p>
        ) : (
          <div className="space-y-1">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => onSelect(s.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg p-2 text-left text-sm transition-colors hover:bg-muted/50",
                  activeSessionId === s.id && "bg-muted"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{s.title}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatRelative(s.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
