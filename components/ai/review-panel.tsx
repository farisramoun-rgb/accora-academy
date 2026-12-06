"use client";

import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ai/message";
import { cn } from "@/lib/utils";
import type { AIMessage } from "@/types/ai";
import type { WeakArea } from "@/components/study/weak-areas-card";

interface ReviewPanelProps {
  messages: AIMessage[];
  isLoading: boolean;
  error: string | null;
  userName?: string;
  userImage?: string;
  onDiscuss: (prompt: string) => void;
}

const BAND_COLOR: Record<WeakArea["band"], string> = {
  red: "bg-red-500",
  orange: "bg-orange-500",
  green: "bg-emerald-500",
};

export function ReviewPanel({ messages, isLoading, error, userName, userImage, onDiscuss }: ReviewPanelProps) {
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/study/overview")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setWeakAreas(data.weakAreas ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b p-4">
        <p className="text-sm font-medium">Topics to review</p>
        {weakAreas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No weak topics tracked yet — practice a few Quick Checks to see them here.
          </p>
        ) : (
          weakAreas.map((area) => (
            <div key={area.topicId} className="flex items-center justify-between rounded-lg border p-2.5">
              <div className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", BAND_COLOR[area.band])} />
                <span className="text-sm">{area.title}</span>
                <span className="text-xs text-muted-foreground">{Math.round(area.score)}%</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={isLoading}
                onClick={() =>
                  onDiscuss(
                    `I scored ${Math.round(area.score)}% on "${area.title}". Help me review this topic and understand where I might be going wrong.`
                  )
                }
              >
                Discuss with AI
              </Button>
            </div>
          ))
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="max-w-[85%] rounded-lg bg-muted px-4 py-2 text-sm">
              Pick a topic above to start a focused review session.
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <Message key={m.id} role={m.role} content={m.content} sources={m.sources} userName={userName} userImage={userImage} />
          ))
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
