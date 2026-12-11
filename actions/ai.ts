"use server";

import { auth } from "@/lib/auth";
import { chat, explain, summarize, generateFlashcards } from "@/services/ai.service";
import { arcjetAI } from "@/lib/arcjet";
import { request } from "@arcjet/next";
import { chatMessageSchema, explainSchema, summarizeSchema, flashcardSchema } from "@/schemas/ai";
import { estimateTokens, AiProviderError, aiErrorMessage } from "@/lib/ai/provider";
import {
  AiBusyError,
  AiInputTooLongError,
  AiQuotaError,
  getAiSettings,
} from "@/lib/ai/usage-limits";
import { AiTutorDisabledError, executeMeteredAi } from "@/lib/ai/execute";

/** Student-safe copy for server-action callers (no provider internals leak). */
function publicMessage(error: unknown): string {
  if (error instanceof AiQuotaError) return aiErrorMessage("daily_limit");
  if (error instanceof AiBusyError) return aiErrorMessage("busy");
  if (error instanceof AiInputTooLongError) return aiErrorMessage("input_too_long");
  if (error instanceof AiTutorDisabledError) return aiErrorMessage("disabled");
  if (error instanceof AiProviderError) return aiErrorMessage(error.code);
  return "Something went wrong while answering. Please try again.";
}

export async function sendChatMessage(data: {
  message: string;
  topicId?: string;
  history?: { role: "user" | "assistant"; content: string }[];
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const req = await request();
  const decision = await arcjetAI.protect(req, {
    userId: session.user.id,
  });

  if (decision.isDenied()) {
    return { error: "Rate limit exceeded. Please try again later." };
  }

  const validated = chatMessageSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const settings = await getAiSettings();
    const historyTokens = (validated.data.history ?? []).reduce(
      (sum, entry) => sum + estimateTokens(entry.content),
      0,
    );
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "tutor",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(validated.data.message) + historyTokens + 2_000,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await chat(
          {
            message: validated.data.message,
            history: validated.data.history,
            topicId: validated.data.topicId,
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
    return { content: outcome.result.content, sources: outcome.result.sources };
  } catch (error) {
    return { error: publicMessage(error) };
  }
}

export async function explainConcept(data: {
  concept: string;
  topicId?: string;
  context?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = explainSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const settings = await getAiSettings();
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "explain",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(validated.data.concept) +
          estimateTokens(validated.data.context ?? "") +
          600,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await explain(validated.data.concept, validated.data.context, {
          model,
          maxInputTokens: effective.maxInputTokens,
          maxOutputTokens: effective.maxOutputTokens,
          timeoutMs: effective.requestTimeoutMs,
        });
        return {
          result: response.data,
          usage: response.usage,
          model: response.model,
          providerRequestId: response.providerRequestId,
        };
      },
    });
    return { data: outcome.result };
  } catch (error) {
    return { error: publicMessage(error) };
  }
}

export async function summarizeContent(data: {
  content: string;
  topicId?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = summarizeSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const settings = await getAiSettings();
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "summarize",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(validated.data.content) + 600,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await summarize(validated.data.content, {
          model,
          maxInputTokens: effective.maxInputTokens,
          maxOutputTokens: effective.maxOutputTokens,
          timeoutMs: effective.requestTimeoutMs,
        });
        return {
          result: response.data,
          usage: response.usage,
          model: response.model,
          providerRequestId: response.providerRequestId,
        };
      },
    });
    return { data: outcome.result };
  } catch (error) {
    return { error: publicMessage(error) };
  }
}

export async function generateFlashcardsAction(data: {
  content: string;
  count?: number;
  topicId?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = flashcardSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const settings = await getAiSettings();
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "flashcards",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(validated.data.content) + 600,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await generateFlashcards(
          validated.data.content,
          validated.data.count,
          {
            model,
            maxInputTokens: effective.maxInputTokens,
            maxOutputTokens: effective.maxOutputTokens,
            timeoutMs: effective.requestTimeoutMs,
          },
        );
        return {
          result: response.data,
          usage: response.usage,
          model: response.model,
          providerRequestId: response.providerRequestId,
        };
      },
    });
    return { data: outcome.result };
  } catch (error) {
    return { error: publicMessage(error) };
  }
}
