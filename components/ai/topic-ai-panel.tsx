"use client";

import { useEffect, useRef } from "react";
import { Bot, RefreshCw, Lightbulb, PencilLine, ArrowRight, FileText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ai/message";
import { Input as ChatInput } from "@/components/ai/input";
import { useAI } from "@/hooks/use-ai";
import { useAuth } from "@/hooks/use-auth";

interface TopicAiPanelProps {
  topicId: string;
  topicTitle: string;
}

/** Topic-scoped quick actions, each routed through the matching tutor skill. The panel itself is
 *  always in CHAT mode (so resumed sessions land back in the main Chat tab). */
const QUICK_ACTIONS = [
  { icon: RefreshCw, label: "Explain differently", prompt: "Can you explain this topic differently?", skill: "explain" },
  { icon: Lightbulb, label: "Give me a mnemonic", prompt: "Give me a mnemonic to remember this topic.", skill: "tutor" },
  { icon: PencilLine, label: "Generate practice problem", prompt: "Generate a practice problem for this topic.", skill: "deep_solve" },
  { icon: ArrowRight, label: "What to study next?", prompt: "Based on this topic, what should I study next?", skill: "study_plan" },
  { icon: FileText, label: "Give me a quick summary", prompt: "Give me a quick summary of this topic.", skill: "tutor" },
];

const SUGGESTED_QUESTIONS = [
  "Why is this important for the exam?",
  "Give me a real-world example.",
  "How is this tested in the exam?",
];

export function TopicAiPanel({ topicId, topicTitle }: TopicAiPanelProps) {
  const { user } = useAuth();
  const {
    messages,
    isLoading,
    error,
    usageInfo,
    canRetry,
    sendMessage,
    retry,
    refreshUsage,
    stop,
    clear,
  } = useAI();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    refreshUsage();
  }, [refreshUsage]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
            <Bot className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold">AI Tutor</span>
        </div>
        <Button variant="outline" size="sm" onClick={clear}>
          New Chat
        </Button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <>
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
                <Bot className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="max-w-[85%] rounded-lg bg-muted px-4 py-2 text-sm">
                Hi {user?.name?.split(" ")[0] ?? "there"}! I&apos;m your AI tutor.
                <br />
                Ask me anything about {topicTitle} or choose a quick action below.
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Quick Actions</p>
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => sendMessage(action.prompt, { topicId, mode: "CHAT", skill: action.skill })}
                  className="flex w-full items-center gap-2 rounded-lg border p-2.5 text-left text-sm transition-colors hover:bg-muted/50"
                >
                  <action.icon className="h-4 w-4 text-primary" />
                  {action.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Ask me anything...</p>
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q, { topicId })}
                  className="w-full rounded-lg border p-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/50"
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        ) : (
          messages.map((m) => (
            <Message
              key={m.id}
              role={m.role}
              content={m.content}
              sources={m.sources}
              userName={user?.name ?? undefined}
              userImage={user?.image ?? undefined}
            />
          ))
        )}

        {error && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-destructive">{error}</p>
            {canRetry && (
              <Button type="button" size="sm" variant="outline" onClick={retry} disabled={isLoading}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Try again
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="border-t p-4">
        <ChatInput
          onSend={(message, imageDataUrl) => sendMessage(message, { topicId, imageDataUrl })}
          onStop={stop}
          isLoading={isLoading}
        />
        {usageInfo && usageInfo.limit > 0 && (
          <p className="mt-2 text-center text-xs text-muted-foreground" aria-live="polite">
            {usageInfo.remaining} of {usageInfo.limit} free tutor requests left today
          </p>
        )}
      </div>
    </div>
  );
}
