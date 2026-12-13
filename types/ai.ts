import type { WebSearchResult } from "@/lib/brave";

export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  /** Web sources the agent used to answer (present only when it searched). */
  sources?: WebSearchResult[];
}

export interface AIChat {
  id: string;
  messages: AIMessage[];
  topic?: string;
  createdAt: Date;
}

export interface AIExplanation {
  concept: string;
  definition: string;
  principles: string[];
  examples: string[];
  commonMistakes: string[];
  examTips: string[];
}

export interface AIFlashcard {
  id: string;
  front: string;
  back: string;
  difficulty: number;
  topicId?: string;
}

export interface AISummary {
  title: string;
  keyPoints: string[];
  summary: string;
  importantTerms: { term: string; definition: string }[];
}

/** Server-reported daily AI allowance (see `lib/ai/usage-limits.ts`). */
export interface AIUsageSummary {
  day: string;
  resetAt: string;
  requestsUsed: number;
  requestLimit: number;
  tokensUsed: number;
  tokenLimit: number;
  globalRequestsUsed: number;
  globalRequestLimit: number;
  globalTokensUsed: number;
  globalTokenLimit: number;
}

export interface AIUsageResponse {
  usage: AIUsageSummary;
  effective: {
    used: number;
    limit: number;
    remaining: number;
    resetAt: string;
  };
  tutorEnabled: boolean;
  plan: {
    window: "day" | "month";
    used: number;
    limit: number | null;
    resetAt: string;
  };
}

export interface AIRequest {
  type: "chat" | "explain" | "summarize" | "flashcards";
  content: string;
  topicId?: string;
  context?: string;
}
