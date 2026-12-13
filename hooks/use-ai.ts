"use client";

import { useState, useCallback, useRef } from "react";
import type { AIMessage, AIUsageResponse, AIUsageSummary } from "@/types/ai";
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

interface ErrorPayload {
  error?: string;
  code?: string;
  retryable?: boolean;
  retryAfter?: number;
}

export function useAI(initialSessionId?: string) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [usage, setUsage] = useState<AIUsageSummary | null>(null);
  const [usageInfo, setUsageInfo] = useState<AIUsageResponse["effective"] | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(initialSessionId);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{ content: string; options: SendOptions } | null>(null);

  const refreshUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/usage");
      if (!res.ok) return;
      const { data } = (await res.json()) as { data?: AIUsageResponse };
      if (data?.usage) setUsage(data.usage);
      if (data?.effective) setUsageInfo(data.effective);
    } catch {
      // Usage is informational; never surface an error for it.
    }
  }, []);

  const performSend = useCallback(
    async (content: string, options: SendOptions) => {
      if (!content.trim() || isLoading) return;

      setError(null);
      setErrorCode(null);
      setCanRetry(false);
      setIsLoading(true);
      lastRequestRef.current = { content: content.trim(), options };

      try {
        abortControllerRef.current = new AbortController();

        // On a retry the failed user turn is already in `messages`; drop it from history so the
        // provider does not receive the same question twice.
        const history = messages.map((m) => ({ role: m.role, content: m.content }));
        const lastHistory = history[history.length - 1];
        if (lastHistory?.role === "user" && lastHistory.content === content.trim()) {
          history.pop();
        }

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
            history,
          }),
          signal: abortControllerRef.current.signal,
        });

        // Streaming path: NDJSON token/done/error events arrive as the answer generates, so
        // the student sees text within ~1s instead of waiting for the full completion.
        const contentType = response.headers.get("content-type") ?? "";
        if (contentType.includes("application/x-ndjson") && response.body) {
          const assistantId = (Date.now() + 1).toString();
          setMessages((prev) => [
            ...prev,
            { id: assistantId, role: "assistant", content: "", timestamp: new Date() },
          ]);
          const removePlaceholderIfEmpty = () =>
            setMessages((prev) => prev.filter((m) => !(m.id === assistantId && !m.content.trim())));
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          try {
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              let nl = buffer.indexOf("\n");
              while (nl >= 0) {
                const line = buffer.slice(0, nl).trim();
                buffer = buffer.slice(nl + 1);
                nl = buffer.indexOf("\n");
                if (!line) continue;
                const evt = JSON.parse(line) as {
                  type?: string;
                  text?: string;
                  content?: string;
                  sources?: unknown;
                  sessionId?: string;
                  usage?: AIUsageSummary;
                  error?: string;
                  code?: string;
                  retryable?: boolean;
                };
                if (evt.type === "token" && evt.text) {
                  const text = evt.text;
                  setMessages((prev) =>
                    prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + text } : m)),
                  );
                } else if (evt.type === "done") {
                  if (evt.usage) setUsage(evt.usage);
                  if (evt.sessionId) setSessionId(evt.sessionId);
                  const finalContent = evt.content;
                  const finalSources = evt.sources;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId
                        ? {
                            ...m,
                            content: finalContent ?? m.content,
                            ...(Array.isArray(finalSources) && finalSources.length > 0
                              ? { sources: finalSources as AIMessage["sources"] }
                              : {}),
                          }
                        : m,
                    ),
                  );
                } else if (evt.type === "error") {
                  setError(evt.error || "The AI tutor couldn't answer that request. Please try again in a moment.");
                  setErrorCode(evt.code ?? "unknown");
                  setCanRetry(evt.retryable === true);
                  removePlaceholderIfEmpty();
                }
              }
            }
          } catch (streamError) {
            if (streamError instanceof Error && streamError.name === "AbortError") {
              removePlaceholderIfEmpty();
              return;
            }
            throw streamError;
          }
          removePlaceholderIfEmpty();
          return;
        }

        const data = (await response.json().catch(() => null)) as
          | (ErrorPayload & {
              content?: string;
              sources?: unknown;
              sessionId?: string;
              usage?: AIUsageSummary;
            })
          | null;

        if (!response.ok) {
          if (data?.usage) setUsage(data.usage);
          setError(
            data?.error ||
              "The AI tutor couldn't answer that request. Please try again in a moment.",
          );
          setErrorCode(data?.code ?? "unknown");
          setCanRetry(data?.retryable === true);
          return;
        }

        if (data?.usage) setUsage(data.usage);
        if (data?.sessionId) setSessionId(data.sessionId);

        const assistantMessage: AIMessage = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: data?.content ?? "",
          timestamp: new Date(),
          ...(Array.isArray(data?.sources) && data.sources.length > 0
            ? { sources: data.sources as AIMessage["sources"] }
            : {}),
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError("We couldn't reach the AI tutor. Please check your connection and try again.");
        setErrorCode("network");
        setCanRetry(true);
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
        void refreshUsage();
      }
    },
    [messages, isLoading, sessionId, refreshUsage],
  );

  const sendMessage = useCallback(
    async (content: string, options: SendOptions = {}) => {
      if (!content.trim() || isLoading) return;

      const userMessage: AIMessage = {
        id: Date.now().toString(),
        role: "user",
        content: content.trim(),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);
      await performSend(content, options);
    },
    [isLoading, performSend],
  );

  /** Retry the last failed turn without duplicating the student's message. */
  const retry = useCallback(async () => {
    const last = lastRequestRef.current;
    if (!last || isLoading) return;
    await performSend(last.content, last.options);
  }, [isLoading, performSend]);

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  const clear = useCallback(() => {
    setMessages([]);
    setError(null);
    setErrorCode(null);
    setCanRetry(false);
    setSessionId(undefined);
    lastRequestRef.current = null;
  }, []);

  const loadSession = useCallback(async (id: string) => {
    setError(null);
    setErrorCode(null);
    setCanRetry(false);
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
        })),
      );
    } catch {
      setError("Failed to load conversation.");
    }
  }, []);

  return {
    messages,
    isLoading,
    error,
    errorCode,
    canRetry,
    usage,
    usageInfo,
    sessionId,
    sendMessage,
    retry,
    refreshUsage,
    stop,
    clear,
    loadSession,
  };
}
