export interface SectionWeightEntry {
  topicId: string;
  topicTitle: string;
  count: number;
}

export interface ExamTemplateSummary {
  id: string;
  title: string;
  description: string | null;
  examType: string;
  certificationId: string | null;
  timeLimit: number | null;
  questionCount: number;
  passingScore: number;
  sectionWeighting: SectionWeightEntry[] | null;
  releaseAt: string | null;
  isPublished: boolean;
  poolSize: number;
  certification?: { id: string; name: string } | null;
}
