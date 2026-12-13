import { z } from "zod";
import { logger } from "@/lib/logger";
import { braveWebSearch, hasBraveSearch, type WebSearchResult } from "@/lib/brave";
import { getSkill } from "@/lib/ai/skills";
import { buildAgentKnowledge } from "@/lib/ai/agents";
import {
  AiProviderError,
  estimateTokens,
  type AiProviderMessage,
  type AiUsageStats,
} from "@/lib/ai/provider";
import { WEB_SEARCH_TOOL } from "@/lib/ai/experiential-labs";
import { getActiveProvider, resolveAiModel } from "@/lib/ai/active-provider";
import {
  EXPLAIN_SYSTEM_PROMPT,
  FLASHCARDS_SYSTEM_PROMPT,
  SUMMARIZE_SYSTEM_PROMPT,
  TUTOR_SYSTEM_PROMPT,
} from "@/lib/ai/prompts";
import { AiInputTooLongError } from "@/lib/ai/usage-limits";
import type { AIExplanation, AISummary, AIFlashcard } from "@/types/ai";

/** Runtime knobs supplied by the metered route (all resolved from admin settings). */
export interface AiRuntime {
  model: string;
  maxInputTokens: number;
  maxOutputTokens: number;
  timeoutMs: number;
}

export interface AiFeatureResult<T> {
  data: T;
  usage: AiUsageStats;
  model: string;
  providerRequestId?: string;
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
  /** Optional token sink: when set (and tools are off for a call), tokens stream as they arrive. */
  onToken?: (text: string) => void;
}

export interface ChatResult {
  content: string;
  /** Web sources the agent actually used this turn (empty unless it searched). */
  sources: WebSearchResult[];
  usage: AiUsageStats;
  model: string;
  providerRequestId?: string;
}

const MAX_LOOP_TURNS = 4;

function emptyUsage(): AiUsageStats {
  return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
}

function addUsage(total: AiUsageStats, next: AiUsageStats): AiUsageStats {
  return {
    inputTokens: total.inputTokens + next.inputTokens,
    outputTokens: total.outputTokens + next.outputTokens,
    totalTokens: total.totalTokens + next.totalTokens,
  };
}

function messagesTokens(messages: AiProviderMessage[]): number {
  return messages.reduce(
    (sum, message) =>
      sum + estimateTokens(message.content ?? "") + (message.imageDataUrl ? 1_000 : 0),
    0,
  );
}

/** Drop the oldest plain history pairs until the prompt fits, then trim the agent's curriculum
 *  block. The student's current message and the skill instructions are never trimmed. */
function buildPrompt(params: {
  runtime: AiRuntime;
  fixedSystem: string;
  agentSystem: string;
  history: { role: "user" | "assistant"; content: string }[];
  message: string;
  imageDataUrl?: string;
  reserveForTools: boolean;
}) {
  const { runtime, fixedSystem, message, imageDataUrl } = params;
  const toolReserve = params.reserveForTools ? Math.floor(runtime.maxInputTokens * 0.25) : 0;
  const fixedTokens = estimateTokens(fixedSystem);
  const userTokens = estimateTokens(message) + (imageDataUrl ? 1_000 : 0);

  const history = params.history.slice(-8);
  const historyTokenCount = () => history.reduce((sum, entry) => sum + estimateTokens(entry.content), 0);
  const budgetFor = () =>
    runtime.maxInputTokens - fixedTokens - userTokens - toolReserve;

  while (history.length > 0 && historyTokenCount() + estimateTokens(params.agentSystem) > budgetFor()) {
    history.shift();
  }

  let agentSystem = params.agentSystem;
  const agentBudget = budgetFor() - historyTokenCount();
  if (agentBudget < 32) {
    agentSystem = "";
  } else if (estimateTokens(agentSystem) > agentBudget) {
    const maxChars = Math.max(0, agentBudget * 4);
    agentSystem =
      agentSystem.slice(0, maxChars).trimEnd() +
      "\n\n[Curriculum context truncated to stay within the tutor's input limit.]";
  }

  const estimated = fixedTokens + estimateTokens(agentSystem) + historyTokenCount() + userTokens;
  if (estimated > runtime.maxInputTokens) {
    throw new AiInputTooLongError(estimated, runtime.maxInputTokens);
  }

  const system = [fixedSystem, agentSystem].filter(Boolean).join("\n\n");
  return { system, history };
}

function toolCallQuery(args: string, fallback: string): string {
  try {
    const parsed = JSON.parse(args) as { query?: unknown };
    return typeof parsed.query === "string" && parsed.query.trim() ? parsed.query : fallback;
  } catch {
    return fallback;
  }
}

function dedupeSources(sources: WebSearchResult[]): WebSearchResult[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    if (seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  });
}

export async function chat(params: ChatParams, ai: AiRuntime): Promise<ChatResult> {
  const {
    message,
    history = [],
    topicId,
    imageDataUrl,
    skill: skillParam,
    certificationId,
    onToken,
  } = params;

  const skill = getSkill(skillParam);

  // Layer the prompts: academy persona → certification agent → skill behaviour.
  const agent = await buildAgentKnowledge({ message, certificationId, topicId });
  const fixedSystem = [TUTOR_SYSTEM_PROMPT, skill.systemPrompt].filter(Boolean).join("\n\n");
  const searchAllowed = skill.tools.includes("web_search") && hasBraveSearch();

  const built = buildPrompt({
    runtime: ai,
    fixedSystem,
    agentSystem: agent.systemPrompt,
    history,
    message,
    imageDataUrl,
    reserveForTools: searchAllowed,
  });

  const messages: AiProviderMessage[] = [
    ...built.history.map((entry) => ({ role: entry.role, content: entry.content })),
    {
      role: "user" as const,
      content: message,
      ...(imageDataUrl ? { imageDataUrl } : {}),
    },
  ];

  let searchesLeft = searchAllowed ? skill.maxSearches ?? 0 : 0;
  const sources: WebSearchResult[] = [];
  let usage = emptyUsage();
  let model = resolveAiModel(ai.model);
  let providerRequestId: string | undefined;
  const deadline = Date.now() + ai.timeoutMs;

  const callModel = async (toolsAllowed: boolean) => {
    const remaining = deadline - Date.now();
    if (remaining < 1_000) {
      throw new AiProviderError("timeout", "AI request exceeded its time budget", { retryable: true });
    }
    const provider = getActiveProvider();
    const providerRequest = {
      model,
      messages,
      tools: toolsAllowed ? [WEB_SEARCH_TOOL] : [],
      maxOutputTokens: ai.maxOutputTokens,
      temperature: 0.7,
      timeoutMs: remaining,
    };
    // Stream only tool-free calls: tokens shown mid-tool-loop could not be taken back if the
    // model asks for a tool instead of answering. The final answer call streams in both modes.
    const response =
      onToken && !toolsAllowed && provider.chatStream
        ? await provider.chatStream(providerRequest, { onToken })
        : await provider.chat(providerRequest);
    usage = addUsage(usage, response.usage);
    model = response.model;
    providerRequestId = response.providerRequestId ?? providerRequestId;
    return response;
  };

  try {
    let response = await callModel(searchesLeft > 0);

    for (let turn = 0; turn < MAX_LOOP_TURNS; turn += 1) {
      const toolCalls = response.toolCalls;
      if (toolCalls.length === 0 || searchesLeft <= 0) break;

      messages.push({
        role: "assistant",
        content: response.content || null,
        toolCalls,
      });

      for (const toolCall of toolCalls) {
        if (searchesLeft <= 0) {
          messages.push({
            role: "tool",
            toolCallId: toolCall.id,
            content:
              "No web searches remaining for this turn. Answer from the course content and your tutoring knowledge.",
          });
          continue;
        }
        searchesLeft -= 1;
        const query = toolCallQuery(toolCall.arguments, message);
        try {
          const results = await braveWebSearch(query);
          sources.push(...results);
          messages.push({
            role: "tool",
            toolCallId: toolCall.id,
            content:
              results.length > 0
                ? JSON.stringify(
                    results.map((result) => ({
                      title: result.title,
                      url: result.url,
                      snippet: result.snippet.slice(0, 600),
                    })),
                  )
                : "No useful web results found for that query.",
          });
        } catch (searchError) {
          const detail = searchError instanceof Error ? searchError.message : "search failed";
          logger.warn("Brave web_search failed during chat", { detail });
          messages.push({
            role: "tool",
            toolCallId: toolCall.id,
            content: `The web search failed (${detail}). Answer from the course content; if it doesn't cover the question, say so.`,
          });
        }
      }

      // Keep the tool loop inside the administrator's input budget: if the transcript grew past
      // it, stop searching and make one final answer call without tools.
      const projected = estimateTokens(built.system) + messagesTokens(messages);
      response = await callModel(searchesLeft > 0 && projected <= ai.maxInputTokens);
    }

    if (!response.content.trim() && response.toolCalls.length > 0) {
      // The model wanted another tool turn but we are out of budget/searches.
      response = await callModel(false);
    }

    if (!response.content.trim()) {
      throw new AiProviderError("invalid_response", "Empty tutor completion");
    }

    return {
      content: response.content,
      sources: dedupeSources(sources),
      usage,
      model,
      providerRequestId,
    };
  } catch (error) {
    // Preserve the classified error so the route can show the correct student-safe message.
    if (!(error instanceof AiProviderError)) {
      logger.error("AI chat error", error as Error);
    }
    throw error;
  }
}

/** The model is asked for bare JSON; fenced JSON and chatter around the object are tolerated. */
function parseJsonObject(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1] ?? text;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new AiProviderError("invalid_response", "AI response did not contain a JSON object");
  }
  try {
    return JSON.parse(fenced.slice(start, end + 1));
  } catch {
    throw new AiProviderError("invalid_response", "AI response contained malformed JSON");
  }
}

async function runJsonFeature<T>(
  ai: AiRuntime,
  system: string,
  prompt: string,
  schema: z.ZodType<T>,
): Promise<AiFeatureResult<T>> {
  const response = await getActiveProvider().chat({
    model: resolveAiModel(ai.model),
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    maxOutputTokens: ai.maxOutputTokens,
    temperature: 0.5,
    timeoutMs: ai.timeoutMs,
  });

  const parsed = schema.safeParse(parseJsonObject(response.content));
  if (!parsed.success) {
    throw new AiProviderError("invalid_response", "AI response did not match the expected shape");
  }
  return {
    data: parsed.data,
    usage: response.usage,
    model: response.model,
    providerRequestId: response.providerRequestId,
  };
}

const explanationSchema = z.object({
  concept: z.string(),
  definition: z.string(),
  principles: z.array(z.string()),
  examples: z.array(z.string()),
  commonMistakes: z.array(z.string()),
  examTips: z.array(z.string()),
});

export async function explain(
  concept: string,
  context: string | undefined,
  ai: AiRuntime,
): Promise<AiFeatureResult<AIExplanation>> {
  const prompt = context
    ? `Explain the following accounting concept: "${concept}"\n\nAdditional context: ${context}`
    : `Explain the following accounting concept: "${concept}"`;

  return runJsonFeature(
    ai,
    `${EXPLAIN_SYSTEM_PROMPT}

Return ONLY a JSON object with this shape:
{"concept":"string","definition":"string","principles":["string"],"examples":["string"],"commonMistakes":["string"],"examTips":["string"]}`,
    prompt,
    explanationSchema,
  );
}

const summarySchema = z.object({
  title: z.string(),
  keyPoints: z.array(z.string()),
  summary: z.string(),
  importantTerms: z.array(z.object({ term: z.string(), definition: z.string() })),
});

export async function summarize(
  content: string,
  ai: AiRuntime,
): Promise<AiFeatureResult<AISummary>> {
  return runJsonFeature(
    ai,
    `${SUMMARIZE_SYSTEM_PROMPT}

Return ONLY a JSON object with this shape:
{"title":"string","keyPoints":["string"],"summary":"string","importantTerms":[{"term":"string","definition":"string"}]}`,
    `Summarize the following content:\n\n${content}`,
    summarySchema,
  );
}

const flashcardsSchema = z.object({
  flashcards: z.array(
    z.object({
      front: z.string(),
      back: z.string(),
      difficulty: z.number(),
    }),
  ),
});

export async function generateFlashcards(
  content: string,
  count: number,
  ai: AiRuntime,
): Promise<AiFeatureResult<AIFlashcard[]>> {
  const outcome = await runJsonFeature(
    ai,
    `${FLASHCARDS_SYSTEM_PROMPT}

Return ONLY a JSON object with this shape:
{"flashcards":[{"front":"string","back":"string","difficulty":1}]}

Generate exactly ${count} flashcards. Difficulty is a number from 1 to 5.`,
    `Generate flashcards from the following content:\n\n${content}`,
    flashcardsSchema,
  );

  return {
    ...outcome,
    data: outcome.data.flashcards.map((card) => ({
      id: crypto.randomUUID(),
      front: card.front,
      back: card.back,
      difficulty: Math.min(5, Math.max(1, Math.round(card.difficulty))),
    })),
  };
}
