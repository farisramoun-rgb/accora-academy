"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ai/message";
import type { AIMessage } from "@/types/ai";
import type { WeakArea } from "@/components/study/weak-areas-card";

interface StudyPlanPanelProps {
  messages: AIMessage[];
  isLoading: boolean;
  error: string | null;
  userName?: string;
  userImage?: string;
  onGenerate: (prompt: string) => void;
}

export function StudyPlanPanel({
  messages,
  isLoading,
  error,
  userName,
  userImage,
  onGenerate,
}: StudyPlanPanelProps) {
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

  function handleGenerate() {
    const context =
      weakAreas.length > 0
        ? `My weakest topics right now are: ${weakAreas.map((w) => `${w.title} (${Math.round(w.score)}%)`).join(", ")}.`
        : "I don't have specific weak areas tracked yet.";
    onGenerate(
      `Build me a personalized weekly study plan. ${context} Prioritize the topics I'm weakest in and structure it by day.`
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-4">
        <Button onClick={handleGenerate} disabled={isLoading}>
          <CalendarRange className="h-4 w-4" />
          Generate My Study Plan
        </Button>
        {weakAreas.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Based on your weak areas: {weakAreas.map((w) => w.title).join(", ")}
          </p>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="max-w-[85%] rounded-lg bg-muted px-4 py-2 text-sm">
              Click &quot;Generate My Study Plan&quot; and I&apos;ll build one based on your real progress.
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
