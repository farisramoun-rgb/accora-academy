"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, MessageSquare } from "lucide-react";

interface TicketReply {
  id: string;
  authorName: string | null;
  isStaff: boolean;
  isInternal: boolean;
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

const CANNED_RESPONSES = [
  {
    label: "Password reset",
    text: "I've sent a password reset link to your email address. It should arrive within a few minutes — check your spam folder if you don't see it. Let me know if you're still having trouble.",
  },
  {
    label: "Plan change",
    text: "I've updated your plan as requested. The change is effective immediately, and any billing adjustment will show on your next invoice. Let me know if anything doesn't look right.",
  },
  {
    label: "Certification switch",
    text: "I've switched your certification access as requested. You should see the new content immediately — try refreshing the Study page if it doesn't show up right away.",
  },
  {
    label: "Exam retake limits",
    text: "Your current plan includes a limited number of mock exam retakes, which resets when you upgrade. I can walk you through the options if you'd like more retakes.",
  },
];

export default function SupportTicketsPage() {
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketSearch, setTicketSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewing, setViewing] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyInternal, setReplyInternal] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);

  const fetchTickets = useCallback(async () => {
    const params = new URLSearchParams();
    if (ticketSearch) params.set("search", ticketSearch);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const res = await fetch(`/api/admin/tickets?${params.toString()}`);
    const data = await res.json();
    setTickets(data.data ?? []);
  }, [ticketSearch, statusFilter]);

  useEffect(() => {
    Promise.resolve().then(() =>
      Promise.all([
        fetchTickets(),
        fetch("/api/admin/tickets/agents").then((r) => r.json()).then((d) => setAgents(d.data ?? [])),
      ]).finally(() => setLoading(false))
    );
  }, [fetchTickets]);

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
      body: JSON.stringify({ message: replyText, isInternal: replyInternal }),
    });
    const data = await res.json().catch(() => ({}));
    setSendingReply(false);
    if (!res.ok) {
      toast.error(data.error || "Failed to send reply");
      return;
    }
    setReplyText("");
    setReplyInternal(false);
    setViewing((prev) => (prev ? { ...prev, replies: [...prev.replies, data.data], status: "IN_PROGRESS" } : prev));
    fetchTickets();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Support Tickets" description="Assigned tickets, prioritized, with internal notes." />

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
              {[...tickets]
                .sort((a, b) => (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0))
                .map((t) => (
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
              <div
                key={r.id}
                className={`rounded-lg border p-3 text-sm ${r.isInternal ? "border-amber-500/50 bg-amber-500/10" : r.isStaff ? "bg-primary/5" : ""}`}
              >
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {r.isStaff ? `${r.authorName ?? "Staff"} (Staff)` : r.authorName ?? "Student"} ·{" "}
                  {new Date(r.createdAt).toLocaleString()}
                  {r.isInternal && " · Internal note (not visible to student)"}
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
          <div className="flex flex-wrap gap-1">
            {CANNED_RESPONSES.map((c) => (
              <Button key={c.label} variant="outline" size="sm" onClick={() => setReplyText(c.text)}>
                {c.label}
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <Textarea rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Reply to the student..." />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox checked={replyInternal} onCheckedChange={(v) => setReplyInternal(v === true)} />
                Internal note (not visible to student)
              </label>
              <Button size="sm" onClick={handleReply} disabled={sendingReply || !replyText.trim()}>
                {sendingReply ? "Sending..." : replyInternal ? "Add Note" : "Send Reply"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const PRIORITY_RANK: Record<string, number> = { URGENT: 3, HIGH: 2, NORMAL: 1, LOW: 0 };
