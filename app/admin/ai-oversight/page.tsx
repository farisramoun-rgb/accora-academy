"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Flag, Trash2, Plus, X } from "lucide-react";
import { ConversationReviewDialog, type AdminChatSession as BaseAdminChatSession } from "@/components/admin/conversation-review-dialog";

interface AdminChatSession extends BaseAdminChatSession {
  updatedAt: string;
}

interface Mnemonic {
  id: string;
  type: string;
  content: string;
  isApproved: boolean;
  topic: { id: string; title: string } | null;
  certification: { id: string; name: string } | null;
}

interface CertOption {
  id: string;
  name: string;
}

export default function AiOversightPage() {
  const [loading, setLoading] = useState(true);
  const [certifications, setCertifications] = useState<CertOption[]>([]);

  const [sessions, setSessions] = useState<AdminChatSession[]>([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [reviewing, setReviewing] = useState<AdminChatSession | null>(null);

  const [mnemonics, setMnemonics] = useState<Mnemonic[]>([]);
  const [newType, setNewType] = useState("MNEMONIC");
  const [newContent, setNewContent] = useState("");

  const [guardrailCert, setGuardrailCert] = useState("");
  const [terminology, setTerminology] = useState<string[]>([]);
  const [newTerm, setNewTerm] = useState("");
  const [instructions, setInstructions] = useState("");
  const [savingGuardrail, setSavingGuardrail] = useState(false);

  const fetchSessions = useCallback(async (flagged: boolean) => {
    const res = await fetch(`/api/admin/chat-sessions${flagged ? "?flagged=true" : ""}`);
    const data = await res.json();
    setSessions(data.data ?? []);
  }, []);

  const fetchMnemonics = useCallback(async () => {
    const res = await fetch("/api/admin/mnemonics");
    const data = await res.json();
    setMnemonics(data.data ?? []);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchSessions(false),
      fetchMnemonics(),
      fetch("/api/study")
        .then((r) => r.json())
        .then((data) => {
          const certs = (data.data ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name }));
          setCertifications(certs);
          if (certs[0]) setGuardrailCert(certs[0].id);
        }),
    ]).finally(() => setLoading(false));
  }, [fetchSessions, fetchMnemonics]);

  useEffect(() => {
    if (!guardrailCert) return;
    fetch(`/api/admin/guardrails?certificationId=${guardrailCert}`)
      .then((r) => r.json())
      .then((data) => {
        setTerminology(data.data?.approvedTerminology ?? []);
        setInstructions(data.data?.instructions ?? "");
      });
  }, [guardrailCert]);

  async function handleCreateMnemonic() {
    if (!newContent.trim()) return;
    await fetch("/api/admin/mnemonics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: newType, content: newContent.trim(), isApproved: true }),
    });
    setNewContent("");
    fetchMnemonics();
  }

  async function handleToggleApprove(m: Mnemonic) {
    await fetch(`/api/admin/mnemonics/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isApproved: !m.isApproved }),
    });
    fetchMnemonics();
  }

  async function handleDeleteMnemonic(id: string) {
    await fetch(`/api/admin/mnemonics/${id}`, { method: "DELETE" });
    fetchMnemonics();
  }

  function addTerm() {
    if (!newTerm.trim() || terminology.includes(newTerm.trim())) return;
    setTerminology((prev) => [...prev, newTerm.trim()]);
    setNewTerm("");
  }
  function removeTerm(term: string) {
    setTerminology((prev) => prev.filter((t) => t !== term));
  }

  async function handleSaveGuardrail() {
    setSavingGuardrail(true);
    await fetch("/api/admin/guardrails", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificationId: guardrailCert, approvedTerminology: terminology, instructions }),
    });
    setSavingGuardrail(false);
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="AI Tutor Oversight" description="Review conversations, curate approved content, and set guardrails." />

      <Tabs defaultValue="conversations">
        <TabsList variant="line">
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
          <TabsTrigger value="mnemonics">Mnemonics &amp; Analogies</TabsTrigger>
          <TabsTrigger value="guardrails">Guardrails</TabsTrigger>
        </TabsList>

        <TabsContent value="conversations" className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={flaggedOnly}
              onCheckedChange={(v) => {
                setFlaggedOnly(!!v);
                fetchSessions(!!v);
              }}
            />
            Show flagged only
          </label>

          {sessions.length === 0 ? (
            <EmptyState title="No conversations" description="Student AI Tutor conversations will show up here." />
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
                  </div>
                  {s.isFlagged && (
                    <Badge variant="destructive" className="flex items-center gap-1">
                      <Flag className="h-3 w-3" />
                      Flagged
                    </Badge>
                  )}
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(s.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="mnemonics" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Mnemonic / Analogy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Select value={newType} onValueChange={(v) => v && setNewType(v)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MNEMONIC">Mnemonic</SelectItem>
                    <SelectItem value="ANALOGY">Analogy</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={handleCreateMnemonic} disabled={!newContent.trim()}>
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
              <Textarea
                placeholder="e.g. 'DEAD CLIC' for accounts that increase with a debit: Dividends, Expenses, Assets, Drawings / Common stock, Liabilities, Income, Capital"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={2}
              />
            </CardContent>
          </Card>

          {mnemonics.length === 0 ? (
            <EmptyState title="No mnemonics yet" description="Approved mnemonics and analogies get suggested to the AI tutor." />
          ) : (
            <div className="space-y-2">
              {mnemonics.map((m) => (
                <div key={m.id} className="flex items-start gap-3 rounded-lg border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant="outline">{m.type}</Badge>
                      {m.topic && <span className="text-xs text-muted-foreground">{m.topic.title}</span>}
                    </div>
                    <p className="text-sm">{m.content}</p>
                  </div>
                  <button onClick={() => handleToggleApprove(m)}>
                    <Badge variant={m.isApproved ? "default" : "outline"}>
                      {m.isApproved ? "Approved" : "Pending"}
                    </Badge>
                  </button>
                  <Button size="icon-sm" variant="ghost" onClick={() => handleDeleteMnemonic(m.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="guardrails" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Per-Subject Guardrails</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={guardrailCert} onValueChange={(v) => v && setGuardrailCert(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select certification" />
                </SelectTrigger>
                <SelectContent>
                  {certifications.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Approved Terminology</label>
                <div className="flex flex-wrap gap-1.5 rounded-lg border p-2">
                  {terminology.map((t) => (
                    <Badge key={t} variant="secondary" className="flex items-center gap-1">
                      {t}
                      <button onClick={() => removeTerm(t)}>
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                  <input
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTerm();
                      }
                    }}
                    placeholder="Type a term and press Enter"
                    className="flex-1 border-none bg-transparent text-sm outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Additional Guidelines</label>
                <Textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  rows={3}
                  placeholder="e.g. Always use US GAAP terminology unless the student asks about IFRS."
                />
              </div>

              <Button onClick={handleSaveGuardrail} disabled={savingGuardrail || !guardrailCert}>
                {savingGuardrail ? "Saving..." : "Save Guardrails"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConversationReviewDialog
        open={!!reviewing}
        onOpenChange={(open) => !open && setReviewing(null)}
        session={reviewing}
        onFlagged={() => fetchSessions(flaggedOnly)}
      />
    </div>
  );
}
