"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MessageSquare, Plus, Headset } from "lucide-react";

interface Reply {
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
  assignedAgent: Agent | null;
  replies: Reply[];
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

export default function SupportSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [creating, setCreating] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [viewing, setViewing] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [hasDedicatedAgent, setHasDedicatedAgent] = useState(false);

  const loadTickets = useCallback(async () => {
    const res = await fetch("/api/tickets");
    const data = await res.json();
    setTickets(data.data ?? []);
  }, []);

  useEffect(() => {
    loadTickets().finally(() => setLoading(false));
    fetch("/api/entitlements")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setHasDedicatedAgent(!!data?.data?.dedicatedAgent))
      .catch(() => {});
  }, [loadTickets]);

  async function handleSubmit() {
    if (!subject.trim() || !message.trim()) {
      toast.error("Subject and message are required");
      return;
    }
    setSubmitting(true);
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message, category }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Failed to submit ticket");
      return;
    }
    toast.success("Ticket submitted");
    setSubject("");
    setMessage("");
    setCategory("OTHER");
    setCreating(false);
    loadTickets();
  }

  async function handleReply() {
    if (!viewing || !replyText.trim()) return;
    setSendingReply(true);
    const res = await fetch(`/api/tickets/${viewing.id}/replies`, {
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
    await loadTickets();
    setViewing((prev) => (prev ? { ...prev, replies: [...prev.replies, data.data] } : prev));
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Support" description="Submit a ticket or check on an existing one.">
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />
          New Ticket
        </Button>
      </PageHeader>

      {tickets.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-8 w-8 text-muted-foreground" />}
          title="No support tickets"
          description="Questions or issues? Submit a ticket and we'll get back to you."
        />
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <button
              key={t.id}
              onClick={() => setViewing(t)}
              className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.subject}</p>
                <p className="text-xs text-muted-foreground">
                  {t.category} · {new Date(t.createdAt).toLocaleDateString()}
                  {t.replies.length > 0 ? ` · ${t.replies.length} repl${t.replies.length === 1 ? "y" : "ies"}` : ""}
                  {hasDedicatedAgent && t.assignedAgent && ` · Agent: ${t.assignedAgent.name ?? t.assignedAgent.email}`}
                </p>
              </div>
              {t.priority === "HIGH" || t.priority === "URGENT" ? (
                <Badge variant={PRIORITY_VARIANT[t.priority]}>{t.priority}</Badge>
              ) : null}
              <Badge variant={STATUS_VARIANT[t.status] ?? "outline"}>{t.status.replace("_", " ")}</Badge>
            </button>
          ))}
        </div>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Support Ticket</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => v && setCategory(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BUG">Bug Report</SelectItem>
                  <SelectItem value="BILLING">Billing</SelectItem>
                  <SelectItem value="CONTENT">Content Issue</SelectItem>
                  <SelectItem value="ACCOUNT">Account</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Message</Label>
              <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue..." />
            </div>
            <Button className="w-full" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Ticket"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {viewing?.subject}
              {viewing && <Badge variant={STATUS_VARIANT[viewing.status] ?? "outline"}>{viewing.status.replace("_", " ")}</Badge>}
            </DialogTitle>
          </DialogHeader>
          {hasDedicatedAgent && viewing?.assignedAgent && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-2 text-sm">
              <Headset className="h-4 w-4 text-primary" />
              Your dedicated agent: {viewing.assignedAgent.name ?? viewing.assignedAgent.email}
            </div>
          )}
          <div className="max-h-80 space-y-3 overflow-y-auto">
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">{viewing?.message}</div>
            {viewing?.replies.map((r) => (
              <div key={r.id} className={`rounded-lg border p-3 text-sm ${r.isStaff ? "bg-primary/5" : ""}`}>
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {r.isStaff ? `${r.authorName ?? "Support"} (Staff)` : r.authorName ?? "You"} ·{" "}
                  {new Date(r.createdAt).toLocaleString()}
                </p>
                {r.message}
              </div>
            ))}
          </div>
          {viewing?.status !== "CLOSED" && (
            <div className="space-y-2">
              <Textarea rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write a reply..." />
              <Button size="sm" onClick={handleReply} disabled={sendingReply || !replyText.trim()}>
                {sendingReply ? "Sending..." : "Send Reply"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
