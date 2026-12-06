import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { anthropic, AI_MODELS, AI_SYSTEM_PROMPTS } from "@/lib/anthropic";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { braveWebSearch, hasBraveSearch, type WebSearchResult } from "@/lib/brave";
import { getSkill, type SkillId } from "@/lib/ai/skills";
import { buildAgentKnowledge } from "@/lib/ai/agents";
import type { AIExplanation, AISummary, AIFlashcard } from "@/types/ai";

const MAX_TOKENS = 2000;

type SupportedImageType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

function parseImageDataUrl(dataUrl: string): { mediaType: SupportedImageType; data: string } {
  const match = /^data:(image\/(?:jpeg|png|gif|webp));base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error("Unsupported image format");
  }
  return { mediaType: match[1] as SupportedImageType, data: match[2] };
}

export interface ChatParams {
  message: string;
  history?: { role: "user" | "assistant"; content: string }[];
  topicId?: string;
  imageDataUrl?: string;
  /** Which skill runs the turn (defaults to the grounded "Ask" tutor). */
  skill?: string;
  /** Which certification sub-agent loads its curriculum for this conversation. */
  certificationId?: string;
}

export interface ChatResult {
  content: string;
  /** Web sources the agent actually used this turn (empty unless it searched). */
  sources: WebSearchResult[];
}

/** The agent-facing web_search tool, backed by Brave. Only mounted for skills that list it. */
const WEB_SEARCH_TOOL: Anthropic.Tool = {
  name: "web_search",
  description:
    "Search the public web for current, authoritative information (standards updates, regulator announcements, professional-body guidance). Use it ONLY when the question goes beyond the course content in your system prompt — that content always takes precedence.",
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "A precise web search query" },
    },
    required: ["query"],
  },
};

/** Hard cap on model turns in the tool loop, independent of maxSearches. */
const MAX_LOOP_TURNS = 5;

export async function chat({
  message,
  history = [],
  topicId,
  imageDataUrl,
  skill: skillParam,
  certificationId,
}: ChatParams): Promise<ChatResult> {
  try {
    const skill = getSkill(skillParam);

    // Layer the prompts: base academy persona → certification agent → skill behaviour.
    const agent = await buildAgentKnowledge({ message, certificationId, topicId });
    const system = [AI_SYSTEM_PROMPTS.tutor, agent.systemPrompt, skill.systemPrompt].join("\n\n");

    const userContent: Anthropic.MessageParam["content"] = imageDataUrl
      ? (() => {
          const image = parseImageDataUrl(imageDataUrl);
          return [
            {
              type: "image" as const,
              source: { type: "base64" as const, media_type: image.mediaType, data: image.data },
            },
            { type: "text" as const, text: message },
          ];
        })()
      : message;

    const messages: Anthropic.MessageParam[] = [
      ...history.map((entry) => ({ role: entry.role, content: entry.content })),
      { role: "user", content: userContent },
    ];

    const searchAllowed = skill.tools.includes("web_search") && hasBraveSearch();
    let searchesLeft = searchAllowed ? skill.maxSearches ?? 0 : 0;
    const sources: WebSearchResult[] = [];

    let response: Anthropic.Message | null = null;
    for (let turn = 0; turn < MAX_LOOP_TURNS; turn += 1) {
      response = await anthropic.messages.create({
        model: AI_MODELS.chat,
        max_tokens: skill.maxTokens,
        temperature: 0.7,
        system,
        tools: searchesLeft > 0 ? [WEB_SEARCH_TOOL] : [],
        messages,
      });

      const toolUses = response.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
      );
      if (toolUses.length === 0 || searchesLeft <= 0) break;

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const toolUse of toolUses) {
        if (searchesLeft <= 0) {
          toolResults.push({
            type: "tool_result",
            tool_use_id: toolUse.id,
            content: "No web searches remaining for this turn. Answer from the course content and your tutoring knowledge.",
          });
          continue;
        }
        searchesLeft -= 1;
        const query = typeof (toolUse.input as { query?: unknown })?.query === "string"
          ? ((toolUse.input as { query: string }).query)
          : message;
        try {
          const results = await braveWebSearch(query);
          sources.push(...results);
          toolResults.push({
            type: "tool_result",
            tool_use_id: toolUse.id,
            content: results.length > 0
              ? JSON.stringify(results)
              : "No useful web results found for that query.",
          });
        } catch (searchError) {
          const detail = searchError instanceof Error ? searchError.message : "search failed";
          logger.warn("Brave web_search failed during chat", { detail });
          toolResults.push({
            type: "tool_result",
            tool_use_id: toolUse.id,
            content: `The web search failed (${detail}). Answer from the course content; if it doesn't cover the question, say so.`,
          });
        }
      }

      messages.push({ role: "assistant", content: toAssistantBlocks(response.content) });
      messages.push({ role: "user", content: toolResults });
    }

    const textBlocks = (response?.content ?? []).filter(
      (block): block is Anthropic.TextBlock => block.type === "text",
    );
    return {
      content: textBlocks.map((block) => block.text).join("\n") || "I'm sorry, I couldn't generate a response.",
      sources,
    };
  } catch (error) {
    logger.error("AI chat error", error as Error);
    throw new Error("Failed to generate response");
  }
}

/** The assistant turn must be replayed as block params — text and tool_use only. */
function toAssistantBlocks(blocks: Anthropic.ContentBlock[]): Anthropic.ContentBlockParam[] {
  return blocks.flatMap((block) =>
    block.type === "text" || block.type === "tool_use" ? [block] : [],
  );
}

const explanationSchema = z.object({
  concept: z.string(),
  definition: z.string(),
  principles: z.array(z.string()),
  examples: z.array(z.string()),
  commonMistakes: z.array(z.string()),
  examTips: z.array(z.string()),
});

export async function explain(concept: string, context?: string): Promise<AIExplanation> {
  try {
    const prompt = context
      ? `Explain the following accounting concept: "${concept}"\n\nAdditional context: ${context}`
      : `Explain the following accounting concept: "${concept}"`;

    const response = await anthropic.messages.parse({
      model: AI_MODELS.explain,
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
      system: AI_SYSTEM_PROMPTS.explain,
      messages: [{ role: "user", content: prompt }],
      output_config: { format: zodOutputFormat(explanationSchema) },
    });

    if (!response.parsed_output) {
      throw new Error("Failed to parse AI response");
    }
    return response.parsed_output;
  } catch (error) {
    logger.error("AI explain error", error as Error);
    throw new Error("Failed to explain concept");
  }
}

const summarySchema = z.object({
  title: z.string(),
  keyPoints: z.array(z.string()),
  summary: z.string(),
  importantTerms: z.array(z.object({ term: z.string(), definition: z.string() })),
});

export async function summarize(content: string): Promise<AISummary> {
  try {
    const response = await anthropic.messages.parse({
      model: AI_MODELS.summarize,
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
      system: AI_SYSTEM_PROMPTS.summarize,
      messages: [{ role: "user", content: `Summarize the following content:\n\n${content}` }],
      output_config: { format: zodOutputFormat(summarySchema) },
    });

    if (!response.parsed_output) {
      throw new Error("Failed to parse AI response");
    }
    return response.parsed_output;
  } catch (error) {
    logger.error("AI summarize error", error as Error);
    throw new Error("Failed to summarize content");
  }
}

const flashcardsSchema = z.object({
  flashcards: z.array(
    z.object({
      front: z.string(),
      back: z.string(),
      difficulty: z.number(),
    })
  ),
});

export async function generateFlashcards(
  content: string,
  count: number = 5
): Promise<AIFlashcard[]> {
  try {
    const response = await anthropic.messages.parse({
      model: AI_MODELS.flashcards,
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
      system: `${AI_SYSTEM_PROMPTS.flashcards}\n\nGenerate exactly ${count} flashcards.`,
      messages: [{ role: "user", content: `Generate flashcards from the following content:\n\n${content}` }],
      output_config: { format: zodOutputFormat(flashcardsSchema) },
    });

    if (!response.parsed_output) {
      throw new Error("Failed to parse AI response");
    }
    return response.parsed_output.flashcards as AIFlashcard[];
  } catch (error) {
    logger.error("AI flashcards error", error as Error);
    throw new Error("Failed to generate flashcards");
  }
}
