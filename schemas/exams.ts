import { z } from "zod";

export const generateExamSchema = z.object({
  certificationId: z.string().min(1, "Certification is required"),
  topicIds: z.array(z.string()).optional(),
  questionCount: z.number().min(5).max(100).default(20),
  timeLimit: z.number().min(5).max(180).optional(),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
});

export const submitExamSchema = z.object({
  examId: z.string().min(1, "Exam ID is required"),
  answers: z.record(z.string(), z.string()),
  timeTaken: z.number().optional(),
});

export const reviewExamSchema = z.object({
  examId: z.string().min(1, "Exam ID is required"),
  questionId: z.string().min(1, "Question ID is required"),
  rating: z.number().min(1).max(5),
  comment: z.string().optional(),
});

export type GenerateExamInput = z.infer<typeof generateExamSchema>;
export type SubmitExamInput = z.infer<typeof submitExamSchema>;
export type ReviewExamInput = z.infer<typeof reviewExamSchema>;
