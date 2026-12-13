import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { generateFlashcards } from "@/services/ai.service";
import { estimateTokens } from "@/lib/ai/provider";
import { getAiSettings } from "@/lib/ai/usage-limits";
import { executeMeteredAi } from "@/lib/ai/execute";
import { aiErrorResponse } from "@/lib/ai/http";

const MAX_CONTENT_CHARS = 10_000;

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    const requestedCount = typeof body?.count === "number" ? Math.round(body.count) : 5;
    const count = Math.min(20, Math.max(1, requestedCount));

    if (!content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }
    if (content.length > MAX_CONTENT_CHARS) {
      return NextResponse.json(
        { error: `Content is limited to ${MAX_CONTENT_CHARS.toLocaleString()} characters.` },
        { status: 400 },
      );
    }

    const settings = await getAiSettings();
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "flashcards",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(content) + 600,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await generateFlashcards(content, count, {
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

    return NextResponse.json(
      { data: outcome.result, usage: outcome.summary },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return aiErrorResponse(error);
  }
}
