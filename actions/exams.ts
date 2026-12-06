"use server";

import { auth } from "@/lib/auth";
import { generateExam, submitExam, getExams, getExamById, getExamResults } from "@/services/exam.service";
import { arcjetExam } from "@/lib/arcjet";
import { request } from "@arcjet/next";
import { generateExamSchema, submitExamSchema } from "@/schemas/exams";

export async function generateExamAction(data: {
  certificationId: string;
  questionCount?: number;
  timeLimit?: number;
  difficulty?: string;
  topicIds?: string[];
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const req = await request();
  const decision = await arcjetExam.protect(req, {
    userId: session.user.id,
  });

  if (decision.isDenied()) {
    return { error: "Rate limit exceeded. Please wait before generating another exam." };
  }

  const validated = generateExamSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const exam = await generateExam({
      userId: session.user.id,
      certificationId: validated.data.certificationId,
      questionCount: validated.data.questionCount,
      timeLimit: validated.data.timeLimit,
      difficulty: validated.data.difficulty,
      topicIds: validated.data.topicIds,
    });
    return { data: exam };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to generate exam" };
  }
}

export async function submitExamAction(data: {
  examId: string;
  answers: Record<string, string>;
  timeTaken?: number;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const validated = submitExamSchema.safeParse(data);
  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  try {
    const result = await submitExam(
      validated.data.examId,
      session.user.id,
      validated.data.answers,
      validated.data.timeTaken
    );
    return { data: result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to submit exam" };
  }
}

export async function getUserExams(filters?: {
  certificationId?: string;
  status?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const exams = await getExams(session.user.id, filters);
    return { data: exams };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch exams" };
  }
}

export async function getExamDetails(examId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const exam = await getExamById(examId);
    return { data: exam };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch exam" };
  }
}

export async function getUserExamResults() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const results = await getExamResults(session.user.id);
    return { data: results };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to fetch results" };
  }
}
