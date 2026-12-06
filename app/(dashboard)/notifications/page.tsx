"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/shared/loading";
import { cn } from "@/lib/utils";
import {
  Award,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle,
  Info,
  Settings2,
  TriangleAlert,
  ArrowUpRight,
} from "lucide-react";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: "INFO" | "WARNING" | "SUCCESS" | "ACHIEVEMENT" | "SYSTEM";
  read: boolean;
  link?: string | null;
  createdAt: string;
}

type Filter = "all" | "unread";

const TYPE_STYLE: Record<
  Notification["type"],
  { icon: React.ElementType; className: string; label: string }
> = {
  SUCCESS: { icon: CheckCircle, className: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10", label: "Success" },
  ACHIEVEMENT: { icon: Award, className: "text-amber-600 dark:text-amber-500 bg-amber-500/10", label: "Achievement" },
  WARNING: { icon: TriangleAlert, className: "text-amber-600 dark:text-amber-500 bg-amber-500/10", label: "Warning" },
  SYSTEM: { icon: Settings2, className: "text-sky-600 dark:text-sky-400 bg-sky-500/10", label: "System" },
  INFO: { icon: Info, className: "text-primary bg-primary/10", label: "Info" },
};

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => setNotifications(data.data ?? []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const visible = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filter],
  );

  const markAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    } catch {
      // optimistic only — next load reflects the server state
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch("/api/notifications/read-all", { method: "PATCH" });
    } catch {
      // optimistic only
    }
  };

  const open = (notification: Notification) => {
    if (!notification.read) void markAsRead(notification.id);
    if (notification.link) router.push(notification.link);
  };

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Notifications" description="Achievements, reminders, and account updates.">
        <Button variant="outline" onClick={markAllAsRead} disabled={unreadCount === 0}>
          <CheckCheck className="h-4 w-4" />
          Mark all read
        </Button>
      </PageHeader>

      <div className="flex items-center gap-2">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} count={notifications.length}>
          All
        </FilterChip>
        <FilterChip active={filter === "unread"} onClick={() => setFilter("unread")} count={unreadCount}>
          Unread
        </FilterChip>
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            {filter === "unread" && notifications.length > 0 ? (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10">
                  <CheckCircle className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                </span>
                <h3 className="mt-4 font-semibold">All caught up</h3>
                <p className="mt-1 text-sm text-muted-foreground">You&apos;ve read every notification.</p>
              </>
            ) : (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <BellRing className="h-6 w-6 text-primary" />
                </span>
                <h3 className="mt-4 font-semibold">No notifications yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Study streaks, achievements, and account updates will land here.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-1">
          <CardContent className="p-0">
            <ul className="divide-y">
              {visible.map((notification) => {
                const style = TYPE_STYLE[notification.type] ?? TYPE_STYLE.INFO;
                const Icon = style.icon;
                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => open(notification)}
                      className={cn(
                        "group flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50",
                        !notification.read && "bg-primary/[0.04]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          style.className,
                          !notification.read && "ring-2 ring-primary/20",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={cn("text-sm", notification.read ? "font-normal" : "font-semibold")}>
                            {notification.title}
                          </p>
                          <span className="rounded bg-muted px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {style.label}
                          </span>
                          {!notification.read && (
                            <span className="h-2 w-2 rounded-full bg-primary" aria-label="unread" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{notification.message}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{timeAgo(notification.createdAt)}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {notification.link && (
                          <span className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/0 transition-colors group-hover:text-muted-foreground">
                            <ArrowUpRight className="h-4 w-4" />
                          </span>
                        )}
                        {!notification.read && (
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label="Mark as read"
                            onClick={(e) => {
                              e.stopPropagation();
                              void markAsRead(notification.id);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.stopPropagation();
                                void markAsRead(notification.id);
                              }
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100 focus-visible:opacity-100"
                          >
                            <Check className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
        active
          ? "border-primary bg-primary/10 font-medium text-primary"
          : "border-transparent bg-muted/60 text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
      <span className={cn("rounded-full px-1.5 text-xs", active ? "bg-primary/15" : "bg-muted")}>{count}</span>
    </button>
  );
}
