export type QuestionType = "MCQ" | "TBS";
export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";
export type ProblemType = "CONCEPTUAL" | "CALCULATION";

export interface TbsTask {
  prompt: string;
  answer: string;
  explanation?: string;
}

export interface BankQuestion {
  id: string;
  topicId: string | null;
  certificationId: string | null;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  problemType: ProblemType | null;
  question: string;
  options: string[] | null;
  correctAnswer: string | null;
  explanation: string | null;
  distractorRationale: string[] | null;
  tbsScenario: string | null;
  tbsTasks: TbsTask[] | null;
  isPublished: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  topic?: { id: string; title: string } | null;
  certification?: { id: string; name: string } | null;
}
