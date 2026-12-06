import { z } from "zod";

export const chatMessageSchema = z.object({
  message: z.string().min(1, "Message is required").max(4000, "Message is too long"),
  topicId: z.string().optional(),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  })).optional(),
});

export const explainSchema = z.object({
  concept: z.string().min(1, "Concept is required"),
  topicId: z.string().optional(),
  context: z.string().optional(),
});

export const summarizeSchema = z.object({
  content: z.string().min(10, "Content is too short to summarize").max(10000, "Content is too long"),
  topicId: z.string().optional(),
});

export const flashcardSchema = z.object({
  content: z.string().min(10, "Content is too short").max(10000, "Content is too long"),
  count: z.number().min(1).max(20).default(5),
  topicId: z.string().optional(),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
export type ExplainInput = z.infer<typeof explainSchema>;
export type SummarizeInput = z.infer<typeof summarizeSchema>;
export type FlashcardInput = z.infer<typeof flashcardSchema>;
