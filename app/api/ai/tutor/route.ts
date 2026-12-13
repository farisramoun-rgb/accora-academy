import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { chat } from "@/services/ai.service";
import {
  getAiMessageCount,
  getUserEntitlement,
  getUsageWindowStart,
} from "@/services/entitlement.service";
import { PLANS } from "@/lib/stripe";
import { getSkill } from "@/lib/ai/skills";
import { estimateTokens } from "@/lib/ai/provider";
import { getAiSettings } from "@/lib/ai/usage-limits";
import { AiTutorDisabledError, executeMeteredAi } from "@/lib/ai/execute";
import { aiErrorResponse } from "@/lib/ai/http";
import type { StoredMessage, ChatMode } from "@/types/chat";

const MAX_MESSAGE_CHARS = 4_000;
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CHARS = 6_000;
const MAX_IMAGE_CHARS = 5_000_000;

const CHAT_MODES: ChatMode[] = [
  "CHAT",
  "EXPLAIN",
  "PRACTICE",
  "STUDY_PLAN",
  "REVIEW",
  "SOLVE",
  "RESEARCH",
];

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return NextResponse.json(
        { error: `Messages are limited to ${MAX_MESSAGE_CHARS.toLocaleString()} characters. Please shorten your question.` },
        { status: 400 },
      );
    }

    const imageDataUrl =
      typeof body.imageDataUrl === "string" &&
      body.imageDataUrl.startsWith("data:image/") &&
      body.imageDataUrl.length <= MAX_IMAGE_CHARS
        ? body.imageDataUrl
        : undefined;
    if (body.imageDataUrl !== undefined && !imageDataUrl) {
      return NextResponse.json({ error: "Unsupported image attachment" }, { status: 400 });
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (entry): entry is { role: "user" | "assistant"; content: string } =>
              !!entry &&
              typeof entry === "object" &&
              ((entry as { role?: unknown }).role === "user" ||
                (entry as { role?: unknown }).role === "assistant") &&
              typeof (entry as { content?: unknown }).content === "string",
          )
          .map((entry) => ({
            role: entry.role,
            content: entry.content.slice(0, MAX_HISTORY_CHARS),
          }))
          .slice(-MAX_HISTORY_MESSAGES)
      : [];

    const topicId = asOptionalString(body.topicId);
    const sessionId = asOptionalString(body.sessionId);
    const certificationId = asOptionalString(body.certificationId);
    const resolvedSkill = getSkill(asOptionalString(body.skill));
    const requestedMode = asOptionalString(body.mode) as ChatMode | undefined;
    const resolvedMode =
      requestedMode && CHAT_MODES.includes(requestedMode)
        ? requestedMode
        : (resolvedSkill.mode as ChatMode);

    const settings = await getAiSettings();
    if (!settings.tutorEnabled) {
      return aiErrorResponse(new AiTutorDisabledError());
    }

    // Plan-level allowance first (Free: a few messages a day). The application-wide daily caps
    // in `executeMeteredAi` apply on top of this, never instead of it.
    const entitlement = await getUserEntitlement(userId);
    if (entitlement.aiMessagesPerMonth !== null) {
      const since = getUsageWindowStart(entitlement.aiMessagesWindow);
      const used = await getAiMessageCount(userId, since);
      if (used >= entitlement.aiMessagesPerMonth) {
        const periodLabel = entitlement.aiMessagesWindow === "day" ? "today" : "this month";
        return NextResponse.json(
          {
            error: `You've used all ${entitlement.aiMessagesPerMonth} AI tutor messages included in the ${PLANS[entitlement.plan].name} plan ${periodLabel}. The free AI allowance for this plan resets automatically.`,
            code: "plan_limit",
            retryable: false,
          },
          { status: 403 },
        );
      }
    }

    const historyTokens = history.reduce(
      (sum, entry) => sum + estimateTokens(entry.content),
      0,
    );
    const estimatedInputTokens = Math.min(
      settings.maxInputTokens,
      estimateTokens(message) + historyTokens + 2_000,
    );

    // Stream token deltas as NDJSON lines ({type:"token"|"done"|"error"}) so the student sees
    // the answer start within ~1s instead of waiting for the full completion. Validation and
    // plan-limit failures above still return plain JSON and are handled by the client hook.
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (payload: unknown) => {
          try {
            controller.enqueue(encoder.encode(JSON.stringify(payload) + "\n"));
          } catch {
            // Client disconnected; the metered call still finishes and records usage.
          }
        };
        try {
          const outcome = await executeMeteredAi({
            userId,
            feature: "tutor",
            estimatedInputTokens,
            settings,
            onToken: (text) => send({ type: "token", text }),
            run: async ({ model, settings: effective, onToken }) => {
              const response = await chat(
                {
                  message,
                  history,
                  topicId,
                  imageDataUrl,
                  skill: resolvedSkill.id,
                  certificationId,
                  onToken,
                },
                {
                  model,
                  maxInputTokens: effective.maxInputTokens,
                  maxOutputTokens: effective.maxOutputTokens,
                  timeoutMs: effective.requestTimeoutMs,
                },
              );
              return {
                result: response,
                usage: response.usage,
                model: response.model,
                providerRequestId: response.providerRequestId,
              };
            },
          });

          const response = outcome.result;
          let resolvedSessionId = sessionId;
          const now = new Date().toISOString();
          const newMessages: StoredMessage[] = [
            { role: "user", content: message, timestamp: now, imageDataUrl },
            {
              role: "assistant",
              content: response.content,
              timestamp: now,
              ...(response.sources.length > 0 ? { sources: response.sources } : {}),
            },
          ];

          // Persisting the transcript must never discard a response the student already paid for.
          try {
            if (resolvedSessionId) {
              const existing = await prisma.chatSession.findFirst({
                where: { id: resolvedSessionId, userId },
              });
              if (existing) {
                const priorMessages = Array.isArray(existing.messages)
                  ? (existing.messages as unknown as StoredMessage[])
                  : [];
                const isDefaultTitle = existing.title === "New Chat";
                await prisma.chatSession.update({
                  where: { id: existing.id },
                  data: {
                    messages: [...priorMessages, ...newMessages] as unknown as object,
                    title: isDefaultTitle ? message.slice(0, 60) : existing.title,
                  },
                });
              } else {
                resolvedSessionId = undefined;
              }
            }

            if (!resolvedSessionId) {
              const created = await prisma.chatSession.create({
                data: {
                  userId,
                  mode: resolvedMode,
                  skill: resolvedSkill.id,
                  certificationId,
                  topicId: topicId ?? null,
                  title: message.slice(0, 60),
                  messages: newMessages as unknown as object,
                },
              });
              resolvedSessionId = created.id;
            }
          } catch (persistError) {
            logger.warn("Failed to persist AI tutor session", {
              detail: persistError instanceof Error ? persistError.message : String(persistError),
            });
          }

          send({
            type: "done",
            content: response.content,
            sources: response.sources,
            sessionId: resolvedSessionId,
            model: outcome.model,
            usage: outcome.summary,
          });
        } catch (error) {
          const errorResponse = aiErrorResponse(error);
          const body = (await errorResponse
            .json()
            .catch(() => null)) as { error?: string; code?: string; retryable?: boolean; retryAfter?: number } | null;
          send({
            type: "error",
            error: body?.error ?? "Something went wrong while answering. Please try again.",
            code: body?.code ?? "unknown",
            retryable: body?.retryable ?? false,
            retryAfter: body?.retryAfter,
          });
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
    });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
