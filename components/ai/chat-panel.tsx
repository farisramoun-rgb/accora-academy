"use client";

import { useEffect, useRef } from "react";
import { Bot, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ai/message";
import { Input as ChatInput } from "@/components/ai/input";
import { Suggestions } from "@/components/ai/suggestions";
import type { AIMessage } from "@/types/ai";

const FOLLOW_UPS = [
  "Show examples",
  "Give me a practice question",
  "Create a quick summary",
  "Explain with an analogy",
];

interface UsageInfo {
  remaining: number;
  limit: number;
  resetAt: string;
}

interface ChatPanelProps {
  messages: AIMessage[];
  isLoading: boolean;
  error: string | null;
  userName?: string;
  userImage?: string;
  usage?: UsageInfo | null;
  canRetry?: boolean;
  onRetry?: () => void;
  onSend: (message: string, imageDataUrl?: string) => void;
  onStop: () => void;
}

function resetLabel(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return "after the daily reset";
  return `${time.toISOString().slice(11, 16)} UTC`;
}

export function ChatPanel({
  messages,
  isLoading,
  error,
  userName,
  userImage,
  usage,
  canRetry,
  onRetry,
  onSend,
  onStop,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const lastMessage = messages[messages.length - 1];

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <>
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
                <Bot className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="max-w-[85%] rounded-lg bg-muted px-4 py-2 text-sm">
                Hi {userName?.split(" ")[0] ?? "there"}! I&apos;m your AI tutor. Ask me anything about
                accounting concepts, exam strategies, practice problems, or anything else you need help
                with.
                <br />
                What would you like to learn today?
              </div>
            </div>
            <Suggestions onSelect={(s) => onSend(s)} />
          </>
        ) : (
          messages.map((m) => (
            <Message key={m.id} role={m.role} content={m.content} sources={m.sources} userName={userName} userImage={userImage} />
          ))
        )}

        {isLoading && (
          <div className="flex gap-3" aria-live="polite">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted px-4 py-2 text-sm text-muted-foreground">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground/40 border-t-muted-foreground" />
              Thinking...
            </div>
          </div>
        )}

        {error && (
          <div className="flex flex-wrap items-center gap-2 pl-11">
            <p className="text-sm text-destructive">{error}</p>
            {canRetry && onRetry && (
              <Button type="button" size="sm" variant="outline" onClick={onRetry} disabled={isLoading}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Try again
              </Button>
            )}
          </div>
        )}

        {!isLoading && lastMessage?.role === "assistant" && (
          <div className="flex flex-wrap gap-2 pl-11">
            {FOLLOW_UPS.map((q) => (
              <button
                key={q}
                onClick={() => onSend(q)}
                className="rounded-full border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted/50"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t p-4">
        <ChatInput onSend={onSend} onStop={onStop} isLoading={isLoading} />
        {usage && usage.limit > 0 && (
          <p className="mt-2 text-center text-xs text-muted-foreground" aria-live="polite">
            {usage.remaining} of {usage.limit} free tutor requests left today
            {usage.remaining === 0 ? ` — resets at ${resetLabel(usage.resetAt)}` : ""}
          </p>
        )}
        <p className="mt-2 text-center text-xs text-muted-foreground">
          AI Tutor can make mistakes. Please verify important information.
        </p>
      </div>
    </div>
  );
}
