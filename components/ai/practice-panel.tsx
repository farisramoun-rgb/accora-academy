"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, PencilLine } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ai/message";
import { Input as ChatInput } from "@/components/ai/input";
import type { AIMessage } from "@/types/ai";

interface PracticePanelProps {
  messages: AIMessage[];
  isLoading: boolean;
  error: string | null;
  userName?: string;
  userImage?: string;
  onSend: (message: string) => void;
  onStop: () => void;
}

export function PracticePanel({
  messages,
  isLoading,
  error,
  userName,
  userImage,
  onSend,
  onStop,
}: PracticePanelProps) {
  const [topic, setTopic] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function handleGenerate() {
    if (!topic.trim()) return;
    onSend(`Generate a practice problem about "${topic.trim()}" with a step-by-step solution.`);
    setTopic("");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b p-4">
        <Input
          placeholder="Topic, e.g. 'bond amortization'"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
        />
        <Button onClick={handleGenerate} disabled={isLoading || !topic.trim()}>
          <PencilLine className="h-4 w-4" />
          Generate
        </Button>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="max-w-[85%] rounded-lg bg-muted px-4 py-2 text-sm">
              Tell me a topic above and I&apos;ll generate a practice problem with a full solution.
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <Message key={m.id} role={m.role} content={m.content} sources={m.sources} userName={userName} userImage={userImage} />
          ))
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>

      <div className="border-t p-4">
        <ChatInput
          onSend={(message) => onSend(message)}
          onStop={onStop}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
