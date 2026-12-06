export type ChatMode =
  | "CHAT"
  | "EXPLAIN"
  | "PRACTICE"
  | "STUDY_PLAN"
  | "REVIEW"
  | "SOLVE"
  | "RESEARCH";

import type { WebSearchResult } from "@/lib/brave";

export interface StoredMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  imageDataUrl?: string;
  /** Web sources the agent used to answer this turn (assistant messages only). */
  sources?: WebSearchResult[];
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  mode: ChatMode;
  topicId: string | null;
  updatedAt: string;
}

export interface ChatSessionDetail extends ChatSessionSummary {
  messages: StoredMessage[];
}
