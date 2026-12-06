"use server";

import { auth } from "@/lib/auth";
import { chat, explain, summarize, generateFlashcards } from "@/services/ai.service";
import { arcjetAI } from "@/lib/arcjet";
import { request } from "@arcjet/next";
import { chatMessageSchema, explainSchema, summarizeSchema, flashcardSchema } from "@/schemas/ai";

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
    const response = await chat({
      message: validated.data.message,
      history: validated.data.history,
      topicId: validated.data.topicId,
    });
    return { content: response.content };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to get response" };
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
    const response = await explain(
      validated.data.concept,
      validated.data.context
    );
    return { data: response };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to explain concept" };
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
    const response = await summarize(validated.data.content);
    return { data: response };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to summarize content" };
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
    const response = await generateFlashcards(
      validated.data.content,
      validated.data.count
    );
    return { data: response };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to generate flashcards" };
  }
}
