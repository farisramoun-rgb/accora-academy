import { prisma } from "@/lib/prisma";
import { getAccessibleTopicIds } from "@/services/entitlement.service";
import type { TopicRichContent, WeightLevel } from "@/types/topic-content";

const PASSING_SCORE = 75;
const WEIGHT_VALUES: Record<WeightLevel, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

export type SectionBand = "ready" | "needsWork" | "weak" | "critical";

export interface SectionReadiness {
  chapterId: string;
  title: string;
  score: number;
  band: SectionBand;
}

export interface ExamReadiness {
  predictedScore: number;
  passingScore: number;
  predictedResult: string;
  daysToReady: number | null;
  confidenceLevel: "Low" | "Medium" | "High";
  blueprintCoveragePercent: number;
  sections: SectionReadiness[];
}

function sectionBand(score: number): SectionBand {
  if (score >= 75) return "ready";
  if (score >= 55) return "needsWork";
  if (score >= 35) return "weak";
  return "critical";
}

/**
 * Exam Readiness — "am I ready to pass?"
 *
 * Per-topic readiness = (completion% × 0.25) + (practice accuracy% × 0.40) + (mock exam score% × 0.35),
 * where completion is COMPLETED/MASTERED status, practice accuracy is drawn from all logged
 * QuestionAttempts for that topic, and mock exam score is the same but restricted to attempts
 * that came from a MOCK-type exam. Everything then rolls up blueprint-weighted (LOW/MEDIUM/HIGH
 * exam weight from the topic's rich content, so high-weight topics move the needle more) into a
 * per-chapter ("section") score and an overall predicted exam score.
 *
 * "Days to ready" and "confidence level" are transparent pace/data-volume heuristics, not a
 * statistical model — documented inline, not meant to read as more authoritative than that.
 */
export interface ExamReadinessTopic {
  id: string;
  chapterId: string;
  richContent: unknown;
  chapter: { title: string; order: number };
}

export interface ExamReadinessInput {
  topics: ExamReadinessTopic[];
  progressRows: { topicId: string; status: string; lastStudied: Date | null }[];
  questionAttempts: {
    isCorrect: boolean;
    question: { topicId: string | null };
    exam: { examType: string } | null;
  }[];
  mockExamCount: number;
}

export async function getExamReadiness(userId: string): Promise<ExamReadiness | null> {
  const topicIds = await getAccessibleTopicIds(userId);
  if (topicIds.length === 0) return null;

  const [topics, progressRows, questionAttempts, mockExamCount] = await Promise.all([
    prisma.topic.findMany({
      where: { id: { in: topicIds } },
      select: { id: true, chapterId: true, richContent: true, chapter: { select: { title: true, order: true } } },
    }),
    prisma.studyProgress.findMany({
      where: { userId, topicId: { in: topicIds } },
      select: { topicId: true, status: true, lastStudied: true },
    }),
    prisma.questionAttempt.findMany({
      where: { userId, question: { topicId: { in: topicIds } } },
      select: { isCorrect: true, question: { select: { topicId: true } }, exam: { select: { examType: true } } },
    }),
    prisma.exam.count({ where: { userId, examType: "MOCK", isCompleted: true } }),
  ]);

  return computeExamReadiness({ topics, progressRows, questionAttempts, mockExamCount });
}

/** Pure version for callers holding the shared datasets already (the /api/progress loader). */
export function computeExamReadiness(input: ExamReadinessInput): ExamReadiness | null {
  const { topics, progressRows, questionAttempts, mockExamCount } = input;
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const progressByTopic = new Map(progressRows.map((p) => [p.topicId, p]));

  const practiceStats = new Map<string, { correct: number; total: number }>();
  const mockStats = new Map<string, { correct: number; total: number }>();
  for (const qa of questionAttempts) {
    const topicId = qa.question.topicId;
    if (!topicId) continue;

    const bucket = practiceStats.get(topicId) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    if (qa.isCorrect) bucket.correct += 1;
    practiceStats.set(topicId, bucket);

    if (qa.exam?.examType === "MOCK") {
      const mockBucket = mockStats.get(topicId) ?? { correct: 0, total: 0 };
      mockBucket.total += 1;
      if (qa.isCorrect) mockBucket.correct += 1;
      mockStats.set(topicId, mockBucket);
    }
  }

  interface TopicReadiness {
    chapterId: string;
    chapterTitle: string;
    chapterOrder: number;
    weight: number;
    score: number;
    isComplete: boolean;
  }

  const topicReadiness: TopicReadiness[] = topics.map((t) => {
    const richContent = t.richContent as unknown as TopicRichContent | null;
    const weight = WEIGHT_VALUES[richContent?.examWeight ?? "MEDIUM"];
    const progress = progressByTopic.get(t.id);
    const isComplete = progress?.status === "COMPLETED" || progress?.status === "MASTERED";
    const completionPercent = isComplete ? 100 : 0;

    const practice = practiceStats.get(t.id);
    const practiceAccuracy = practice && practice.total > 0 ? (practice.correct / practice.total) * 100 : 0;

    const mock = mockStats.get(t.id);
    const mockScore = mock && mock.total > 0 ? (mock.correct / mock.total) * 100 : 0;

    const score = completionPercent * 0.25 + practiceAccuracy * 0.4 + mockScore * 0.35;

    return {
      chapterId: t.chapterId,
      chapterTitle: t.chapter.title,
      chapterOrder: t.chapter.order,
      weight,
      score,
      isComplete,
    };
  });

  const totalWeight = topicReadiness.reduce((sum, t) => sum + t.weight, 0);
  const predictedScore =
    totalWeight > 0
      ? Math.round(topicReadiness.reduce((sum, t) => sum + t.score * t.weight, 0) / totalWeight)
      : 0;

  const coveredWeight = topicReadiness.filter((t) => t.isComplete).reduce((sum, t) => sum + t.weight, 0);
  const blueprintCoveragePercent = totalWeight > 0 ? Math.round((coveredWeight / totalWeight) * 100) : 0;

  const chapterMap = new Map<string, { title: string; order: number; weightedSum: number; weightTotal: number }>();
  for (const t of topicReadiness) {
    const entry = chapterMap.get(t.chapterId) ?? {
      title: t.chapterTitle,
      order: t.chapterOrder,
      weightedSum: 0,
      weightTotal: 0,
    };
    entry.weightedSum += t.score * t.weight;
    entry.weightTotal += t.weight;
    chapterMap.set(t.chapterId, entry);
  }

  const sections: SectionReadiness[] = Array.from(chapterMap.entries())
    .map(([chapterId, v]) => {
      const score = v.weightTotal > 0 ? Math.round(v.weightedSum / v.weightTotal) : 0;
      return { chapterId, title: v.title, score, band: sectionBand(score), order: v.order };
    })
    .sort((a, b) => a.order - b.order)
    .map(({ order: _order, ...rest }) => rest);

  // Pace-based "time to ready": topics studied in the last 14 days, projected against how many
  // topics still need work (score below the "ready" band).
  const recentlyActiveTopicIds = new Set(
    progressRows.filter((p) => p.lastStudied && p.lastStudied >= fourteenDaysAgo).map((p) => p.topicId)
  );
  const pacePerDay = recentlyActiveTopicIds.size / 14;
  const topicsNotReady = topicReadiness.filter((t) => t.score < 75).length;
  const daysToReady = pacePerDay > 0 ? Math.ceil(topicsNotReady / pacePerDay) : null;

  const gap = PASSING_SCORE - predictedScore;
  let predictedResult: string;
  if (gap <= 0) {
    predictedResult = "On track to pass";
  } else if (gap <= 10) {
    predictedResult =
      daysToReady !== null
        ? `Close — needs ~${Math.ceil(daysToReady / 7)} more week${Math.ceil(daysToReady / 7) === 1 ? "" : "s"}`
        : "Close — keep practicing";
  } else {
    predictedResult = "Not ready yet — needs focused study";
  }

  const totalAttempts = questionAttempts.length;
  const confidenceLevel: ExamReadiness["confidenceLevel"] =
    mockExamCount >= 2 && totalAttempts >= 30 ? "High" : mockExamCount >= 1 || totalAttempts >= 10 ? "Medium" : "Low";

  return {
    predictedScore,
    passingScore: PASSING_SCORE,
    predictedResult,
    daysToReady,
    confidenceLevel,
    blueprintCoveragePercent,
    sections,
  };
}
