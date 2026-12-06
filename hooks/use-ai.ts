"use client";

import { useState, useCallback, useRef } from "react";
import type { AIMessage } from "@/types/ai";
import type { ChatMode } from "@/types/chat";

interface SendOptions {
  topicId?: string;
  imageDataUrl?: string;
  mode?: ChatMode;
  /** Which tutor skill runs (defaults to the grounded "Ask" tutor). */
  skill?: string;
  /** Which certification sub-agent loads its curriculum. */
  certificationId?: string;
}

export function useAI(initialSessionId?: string) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (content: string, options: SendOptions = {}) => {
    if (!content.trim() || isLoading) return;

    const userMessage: AIMessage = {
      id: Date.now().toString(),
      role: "user",
      content: content.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setError(null);

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content.trim(),
          topicId: options.topicId,
          imageDataUrl: options.imageDataUrl,
          mode: options.mode,
          skill: options.skill,
          certificationId: options.certificationId,
          sessionId,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error("Failed to get response");
      }

      const data = await response.json();

      if (data.sessionId) setSessionId(data.sessionId);

      const assistantMessage: AIMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.content,
        timestamp: new Date(),
        ...(Array.isArray(data.sources) && data.sources.length > 0 ? { sources: data.sources } : {}),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError("Failed to get a response. Please try again.");
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [messages, isLoading, sessionId]);

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  const clear = useCallback(() => {
    setMessages([]);
    setError(null);
    setSessionId(undefined);
  }, []);

  const loadSession = useCallback(async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/ai/sessions/${id}`);
      if (!res.ok) return;
      const { data } = await res.json();
      setSessionId(data.id);
      setMessages(
        (data.messages ?? []).map((m: { role: "user" | "assistant"; content: string; timestamp: string; sources?: unknown }, i: number) => ({
          id: `${data.id}-${i}`,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.timestamp),
          ...(m.role === "assistant" && Array.isArray(m.sources) && m.sources.length > 0
            ? { sources: m.sources }
            : {}),
        }))
      );
    } catch {
      setError("Failed to load conversation.");
    }
  }, []);

  return {
    messages,
    isLoading,
    error,
    sessionId,
    sendMessage,
    stop,
    clear,
    loadSession,
  };
}
