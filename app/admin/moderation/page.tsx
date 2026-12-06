"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Flag, Search, MessageSquare } from "lucide-react";
import { ConversationReviewDialog, type AdminChatSession as BaseAdminChatSession } from "@/components/admin/conversation-review-dialog";

interface AdminChatSession extends BaseAdminChatSession {
  updatedAt: string;
}

interface TicketReply {
  id: string;
  authorName: string | null;
  isStaff: boolean;
  message: string;
  createdAt: string;
}

interface Agent {
  id: string;
  name: string | null;
  email: string | null;
}

interface Ticket {
  id: string;
  subject: string;
  message: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
  user: { name: string | null; email: string | null };
  assignedAgent: Agent | null;
  replies: TicketReply[];
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  OPEN: "default",
  IN_PROGRESS: "secondary",
  RESOLVED: "outline",
  CLOSED: "outline",
};

const PRIORITY_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  LOW: "outline",
  NORMAL: "secondary",
  HIGH: "default",
  URGENT: "destructive",
};

export default function AdminModerationPage() {
  const [loading, setLoading] = useState(true);

  const [sessions, setSessions] = useState<AdminChatSession[]>([]);
  const [reviewing, setReviewing] = useState<AdminChatSession | null>(null);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketSearch, setTicketSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewing, setViewing] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);

  const fetchFlagged = useCallback(async () => {
    const res = await fetch("/api/admin/chat-sessions?flagged=true");
    const data = await res.json();
    setSessions(data.data ?? []);
  }, []);

  const fetchTickets = useCallback(async () => {
    const params = new URLSearchParams();
    if (ticketSearch) params.set("search", ticketSearch);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const res = await fetch(`/api/admin/tickets?${params.toString()}`);
    const data = await res.json();
    setTickets(data.data ?? []);
  }, [ticketSearch, statusFilter]);

  useEffect(() => {
    Promise.all([
      fetchFlagged(),
      fetchTickets(),
      fetch("/api/admin/tickets/agents").then((r) => r.json()).then((d) => setAgents(d.data ?? [])),
    ]).finally(() => setLoading(false));
  }, [fetchFlagged, fetchTickets]);

  useEffect(() => {
    const t = setTimeout(() => fetchTickets(), 300);
    return () => clearTimeout(t);
  }, [ticketSearch, statusFilter, fetchTickets]);

  async function handleStatusChange(ticket: Ticket, status: string) {
    const res = await fetch(`/api/admin/tickets/${ticket.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success("Ticket updated");
      fetchTickets();
      if (viewing?.id === ticket.id) setViewing((prev) => (prev ? { ...prev, status } : prev));
    }
  }

  async function handleAssignAgent(ticket: Ticket, agentId: string) {
    const res = await fetch(`/api/admin/tickets/${ticket.id}/assign`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId: agentId === "UNASSIGNED" ? null : agentId }),
    });
    if (res.ok) {
      toast.success("Agent updated");
      const agent = agentId === "UNASSIGNED" ? null : agents.find((a) => a.id === agentId) ?? null;
      fetchTickets();
      if (viewing?.id === ticket.id) setViewing((prev) => (prev ? { ...prev, assignedAgent: agent } : prev));
    }
  }

  async function handleReply() {
    if (!viewing || !replyText.trim()) return;
    setSendingReply(true);
    const res = await fetch(`/api/admin/tickets/${viewing.id}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: replyText }),
    });
    const data = await res.json().catch(() => ({}));
    setSendingReply(false);
    if (!res.ok) {
      toast.error(data.error || "Failed to send reply");
      return;
    }
    setReplyText("");
    setViewing((prev) => (prev ? { ...prev, replies: [...prev.replies, data.data], status: "IN_PROGRESS" } : prev));
    fetchTickets();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Moderation" description="Flagged AI conversations and support tickets." />

      <Tabs defaultValue="tickets">
        <TabsList variant="line">
          <TabsTrigger value="tickets">Support Tickets</TabsTrigger>
          <TabsTrigger value="flagged">Flagged Conversations</TabsTrigger>
        </TabsList>

        <TabsContent value="tickets" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search subject, name, or email..."
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                className="w-72 pl-8"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="RESOLVED">Resolved</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {tickets.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-8 w-8 text-muted-foreground" />}
              title="No support tickets"
              description="Student-submitted tickets will show up here."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="divide-y">
                  {tickets.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setViewing(t)}
                      className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t.subject}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.user.name ?? t.user.email} · {t.category} · {new Date(t.createdAt).toLocaleDateString()}
                          {t.assignedAgent && ` · Assigned: ${t.assignedAgent.name ?? t.assignedAgent.email}`}
                        </p>
                      </div>
                      <Badge variant={PRIORITY_VARIANT[t.priority] ?? "outline"}>{t.priority}</Badge>
                      <Badge variant={STATUS_VARIANT[t.status] ?? "outline"}>{t.status.replace("_", " ")}</Badge>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="flagged" className="mt-4 space-y-3">
          {sessions.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-8 w-8 text-muted-foreground" />}
              title="No flagged conversations"
              description="Conversations flagged from AI Tutor Oversight show up here."
            />
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setReviewing(s)}
                  className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.user.name ?? s.user.email} · {s.mode}
                      {s.topic ? ` · ${s.topic.title}` : ""}
                    </p>
                    {s.flagReason && <p className="mt-1 text-xs text-destructive">{s.flagReason}</p>}
                  </div>
                  <Badge variant="destructive" className="flex items-center gap-1">
                    <Flag className="h-3 w-3" />
                    Flagged
                  </Badge>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(s.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ConversationReviewDialog
        open={!!reviewing}
        onOpenChange={(open) => !open && setReviewing(null)}
        session={reviewing}
        onFlagged={fetchFlagged}
      />

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {viewing?.subject}
              {viewing && <Badge variant={STATUS_VARIANT[viewing.status] ?? "outline"}>{viewing.status.replace("_", " ")}</Badge>}
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            {viewing?.user.name ?? viewing?.user.email} · {viewing?.category}
          </p>
          <div className="max-h-72 space-y-3 overflow-y-auto">
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">{viewing?.message}</div>
            {viewing?.replies.map((r) => (
              <div key={r.id} className={`rounded-lg border p-3 text-sm ${r.isStaff ? "bg-primary/5" : ""}`}>
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {r.isStaff ? `${r.authorName ?? "Staff"} (Staff)` : r.authorName ?? "Student"} ·{" "}
                  {new Date(r.createdAt).toLocaleString()}
                </p>
                {r.message}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={viewing?.status} onValueChange={(v) => v && viewing && handleStatusChange(viewing, v)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="RESOLVED">Resolved</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={viewing?.assignedAgent?.id ?? "UNASSIGNED"}
              onValueChange={(v) => v && viewing && handleAssignAgent(viewing, v)}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Assign agent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                {agents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name ?? a.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Textarea rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Reply to the student..." />
            <Button size="sm" onClick={handleReply} disabled={sendingReply || !replyText.trim()}>
              {sendingReply ? "Sending..." : "Send Reply"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
