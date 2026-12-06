import type { TbsTask } from "@/types/question-bank";

export interface Exam {
  id: string;
  title: string;
  certificationId?: string;
  totalQuestions: number;
  passingScore: number;
  timeLimit?: number;
  isCompleted: boolean;
  tutorMode: boolean;
  questions: ExamQuestion[];
}

export interface ExamQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  distractorRationale?: string[] | null;
  sourceQuestionId?: string | null;
  order: number;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  userId: string;
  answers: Record<string, string>;
  score: number;
  passed: boolean;
  timeTaken?: number;
  completedAt: Date;
}

export interface TopicBreakdownRow {
  topicId: string | null;
  topicTitle: string;
  correct: number;
  total: number;
}

export interface ExamResult {
  attemptId: string;
  examTitle: string;
  certificationId?: string | null;
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctAnswers: number;
  timeTaken?: number;
  expectedSecondsPerQuestion?: number | null;
  questions: ExamQuestionResult[];
  topicBreakdown?: TopicBreakdownRow[] | null;
}

export interface ExamQuestionResult {
  questionId: string;
  sourceQuestionId?: string | null;
  question: string;
  options?: string[];
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation?: string;
  distractorRationale?: string[] | null;
  timeSpentSeconds?: number | null;
  tbsScenario?: string | null;
  tbsTasks?: TbsTask[] | null;
}

export interface ExamFilters {
  certificationId?: string;
  status?: "all" | "completed" | "in-progress" | "not-started";
  sortBy?: "newest" | "score" | "title";
}

export interface ExamState {
  currentQuestion: number;
  answers: Record<string, string>;
  timeRemaining?: number;
  isSubmitted: boolean;
}
