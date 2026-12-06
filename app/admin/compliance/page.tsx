"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Megaphone, Search } from "lucide-react";

interface AuditLog {
  id: string;
  actorId: string;
  actorName: string | null;
  action: string;
  targetUserId: string | null;
  targetLabel: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface Announcement {
  id: string;
  title: string;
  message: string;
  sentByName: string | null;
  recipientCount: number;
  createdAt: string;
}

export default function AdminCompliancePage() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [logSearch, setLogSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (logSearch) params.set("search", logSearch);
    if (actionFilter !== "ALL") params.set("action", actionFilter);
    const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
    const data = await res.json();
    setLogs(data.data ?? []);
    setActions(data.actions ?? []);
  }, [logSearch, actionFilter]);

  const loadAnnouncements = useCallback(async () => {
    const res = await fetch("/api/admin/announcements");
    const data = await res.json();
    setAnnouncements(data.data ?? []);
  }, []);

  useEffect(() => {
    Promise.all([loadLogs(), loadAnnouncements()]).finally(() => setLoading(false));
  }, [loadLogs, loadAnnouncements]);

  useEffect(() => {
    const t = setTimeout(() => loadLogs(), 300);
    return () => clearTimeout(t);
  }, [logSearch, actionFilter, loadLogs]);

  async function handleSendAnnouncement() {
    if (!title.trim() || !message.trim()) {
      toast.error("Title and message are required");
      return;
    }
    if (!confirm("Send this announcement to every active user?")) return;
    setSending(true);
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, message }),
    });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) {
      toast.error(data.error || "Failed to send announcement");
      return;
    }
    toast.success(`Sent to ${data.data.recipientCount} users`);
    setTitle("");
    setMessage("");
    loadAnnouncements();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="System & Compliance" description="Audit trail and platform-wide announcements." />

      <Tabs defaultValue="audit">
        <TabsList variant="line">
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
        </TabsList>

        <TabsContent value="audit" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search actor, target, or action..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                className="w-72 pl-8"
              />
            </div>
            <Select value={actionFilter} onValueChange={(v) => v && setActionFilter(v)}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Actions</SelectItem>
                {actions.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              {logs.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No audit log entries found.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>When</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-sm">{log.actorName ?? log.actorId}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.action}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">{log.targetLabel ?? "—"}</TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                          {log.metadata ? JSON.stringify(log.metadata) : ""}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="announcements" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Broadcast Announcement</CardTitle>
              <CardDescription>Sends a notification to every active user's notification inbox.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Scheduled maintenance" />
              </div>
              <div className="space-y-1.5">
                <Label>Message</Label>
                <Textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="We'll be performing maintenance this weekend..."
                />
              </div>
              <Button onClick={handleSendAnnouncement} disabled={sending}>
                <Megaphone className="h-4 w-4" />
                {sending ? "Sending..." : "Send to All Users"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Past Announcements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-0 p-0">
              {announcements.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">No announcements sent yet.</p>
              ) : (
                <div className="divide-y">
                  {announcements.map((a) => (
                    <div key={a.id} className="p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{a.title}</p>
                        <span className="text-xs text-muted-foreground">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{a.message}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Sent by {a.sentByName ?? "Admin"} to {a.recipientCount} users
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
