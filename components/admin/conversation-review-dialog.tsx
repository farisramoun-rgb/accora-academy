"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Message } from "@/components/ai/message";
import { Flag, FlagOff } from "lucide-react";
import type { StoredMessage } from "@/types/chat";

export interface AdminChatSession {
  id: string;
  title: string;
  mode: string;
  messages: StoredMessage[];
  isFlagged: boolean;
  flagReason: string | null;
  user: { name: string | null; email: string | null };
  topic: { title: string } | null;
}

interface ConversationReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: AdminChatSession | null;
  onFlagged: () => void;
}

export function ConversationReviewDialog({ open, onOpenChange, session, onFlagged }: ConversationReviewDialogProps) {
  const [reason, setReason] = useState(session?.flagReason ?? "");
  const [saving, setSaving] = useState(false);

  if (!session) return null;

  async function handleFlag(isFlagged: boolean) {
    setSaving(true);
    await fetch(`/api/admin/chat-sessions/${session!.id}/flag`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFlagged, flagReason: reason }),
    });
    setSaving(false);
    onFlagged();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{session.title}</DialogTitle>
          <DialogDescription>
            {session.user.name ?? session.user.email} · {session.mode}
            {session.topic ? ` · ${session.topic.title}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {session.messages.map((m, i) => (
            <Message key={i} role={m.role} content={m.content} />
          ))}
        </div>

        <div className="space-y-1.5">
          <Textarea
            placeholder="Reason for flagging (e.g. incorrect explanation of accrual accounting)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
          />
        </div>

        <DialogFooter>
          {session.isFlagged ? (
            <Button variant="outline" onClick={() => handleFlag(false)} disabled={saving}>
              <FlagOff className="h-4 w-4" />
              Unflag
            </Button>
          ) : (
            <Button variant="destructive" onClick={() => handleFlag(true)} disabled={saving}>
              <Flag className="h-4 w-4" />
              Flag for Review
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
