import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { explain } from "@/services/ai.service";
import { estimateTokens } from "@/lib/ai/provider";
import { getAiSettings } from "@/lib/ai/usage-limits";
import { executeMeteredAi } from "@/lib/ai/execute";
import { aiErrorResponse } from "@/lib/ai/http";

const MAX_CONCEPT_CHARS = 2_000;
const MAX_CONTEXT_CHARS = 4_000;

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const concept = typeof body?.concept === "string" ? body.concept.trim() : "";
    const context = typeof body?.context === "string" ? body.context.trim() : undefined;

    if (!concept) {
      return NextResponse.json({ error: "Concept is required" }, { status: 400 });
    }
    if (concept.length > MAX_CONCEPT_CHARS || (context?.length ?? 0) > MAX_CONTEXT_CHARS) {
      return NextResponse.json(
        { error: "That explanation request is too long. Please shorten it and try again." },
        { status: 400 },
      );
    }

    const settings = await getAiSettings();
    const outcome = await executeMeteredAi({
      userId: session.user.id,
      feature: "explain",
      estimatedInputTokens: Math.min(
        settings.maxInputTokens,
        estimateTokens(concept) + estimateTokens(context ?? "") + 600,
      ),
      settings,
      run: async ({ model, settings: effective }) => {
        const response = await explain(concept, context, {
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
