import { prisma } from "@/lib/prisma";
import { getAccessibleTopicIds } from "@/services/entitlement.service";
import type { TopicRichContent, WeightLevel } from "@/types/topic-content";

export type MasteryBand = "mastered" | "comfortable" | "needsReview" | "weak" | "critical" | "notStarted";
export type MasteryIcon = "ready" | "review" | "weak" | "locked";
export type Trend = "up" | "stable" | "down";

export interface TopicMastery {
  topicId: string;
  topicSlug: string;
  chapterId: string;
  chapterSlug: string;
  title: string;
  order: number;
  masteryScore: number;
  band: MasteryBand;
  icon: MasteryIcon;
  problemsAttempted: number;
  accuracyRate: number;
  lastStudied: string | null;
  timesReviewed: number;
  trend: Trend | null;
  aiFlagged: boolean;
  estimatedMinutes: number;
  examWeight: WeightLevel;
}

export interface ChapterMastery {
  chapterId: string;
  chapterSlug: string;
  title: string;
  order: number;
  topics: TopicMastery[];
}

function masteryBand(hasActivity: boolean, score: number): MasteryBand {
  if (!hasActivity) return "notStarted";
  if (score >= 90) return "mastered";
  if (score >= 70) return "comfortable";
  if (score >= 50) return "needsReview";
  if (score >= 30) return "weak";
  return "critical";
}

function masteryIcon(band: MasteryBand): MasteryIcon {
  if (band === "notStarted") return "locked";
  if (band === "mastered" || band === "comfortable") return "ready";
  if (band === "needsReview") return "review";
  return "weak";
}


/**
 * Per-topic mastery heatmap — the drill-down behind the Exam Readiness section's per-chapter
 * scores. Mastery score reuses the same blended formula (completion 25% / practice accuracy 40%
 * / mock exam score 35%, blueprint-weighted) so the numbers stay consistent across the page;
 * "accuracy rate" here is the raw practice-accuracy component shown on its own for diagnosis.
 * Trend compares each topic's most recent attempts against the ones before them — needs at
 * least 4 attempts to say anything, otherwise it's left unknown rather than guessed.
 */
export interface TopicMasteryTopic {
  id: string;
  slug: string;
  title: string;
  order: number;
  richContent: unknown;
  chapterId: string;
  chapter: { slug: string; title: string; order: number };
}

export interface TopicMasteryInput {
  topics: TopicMasteryTopic[];
  progressRows: {
    topicId: string;
    status: string;
    lastStudied: Date | null;
    reviewCount: number;
  }[];
  attempts: {
    isCorrect: boolean;
    answeredAt: Date;
    question: { topicId: string | null };
    exam: { examType: string } | null;
  }[];
}

export async function getTopicMasteryHeatmap(userId: string): Promise<ChapterMastery[] | null> {
  const topicIds = await getAccessibleTopicIds(userId);
  if (topicIds.length === 0) return null;

  const [topics, progressRows, attempts] = await Promise.all([
    prisma.topic.findMany({
      where: { id: { in: topicIds } },
      select: {
        id: true,
        slug: true,
        title: true,
        order: true,
        richContent: true,
        chapterId: true,
        chapter: { select: { slug: true, title: true, order: true } },
      },
      orderBy: { order: "asc" },
    }),
    prisma.studyProgress.findMany({
      where: { userId, topicId: { in: topicIds } },
    }),
    prisma.questionAttempt.findMany({
      where: { userId, question: { topicId: { in: topicIds } } },
      select: {
        isCorrect: true,
        answeredAt: true,
        question: { select: { topicId: true } },
        exam: { select: { examType: true } },
      },
      orderBy: { answeredAt: "asc" },
    }),
  ]);

  return computeTopicMasteryHeatmap({ topics, progressRows, attempts });
}

/** Pure version for callers holding the shared datasets already (the /api/progress loader). */
export function computeTopicMasteryHeatmap(input: TopicMasteryInput): ChapterMastery[] | null {
  const { topics, progressRows, attempts } = input;
  if (topics.length === 0) return null;

  const progressByTopic = new Map(progressRows.map((p) => [p.topicId, p]));

  const attemptsByTopic = new Map<string, typeof attempts>();
  for (const a of attempts) {
    const topicId = a.question.topicId;
    if (!topicId) continue;
    const list = attemptsByTopic.get(topicId) ?? [];
    list.push(a);
    attemptsByTopic.set(topicId, list);
  }

  const chapterMap = new Map<string, ChapterMastery>();
  let worstFlagCandidate: { topicId: string; score: number } | null = null;

  for (const t of topics) {
    const progress = progressByTopic.get(t.id);
    const topicAttempts = attemptsByTopic.get(t.id) ?? [];

    const isComplete = progress?.status === "COMPLETED" || progress?.status === "MASTERED";
    const completionPercent = isComplete ? 100 : 0;

    const correctCount = topicAttempts.filter((a) => a.isCorrect).length;
    const accuracyRate = topicAttempts.length > 0 ? Math.round((correctCount / topicAttempts.length) * 100) : 0;

    const mockAttempts = topicAttempts.filter((a) => a.exam?.examType === "MOCK");
    const mockCorrect = mockAttempts.filter((a) => a.isCorrect).length;
    const mockScore = mockAttempts.length > 0 ? (mockCorrect / mockAttempts.length) * 100 : 0;

    const masteryScore = Math.round(completionPercent * 0.25 + accuracyRate * 0.4 + mockScore * 0.35);

    const hasActivity = !!progress || topicAttempts.length > 0;
    const band = masteryBand(hasActivity, masteryScore);
    const icon = masteryIcon(band);

    let trend: Trend | null = null;
    if (topicAttempts.length >= 4) {
      const mid = Math.floor(topicAttempts.length / 2);
      const earlier = topicAttempts.slice(0, mid);
      const recent = topicAttempts.slice(mid);
      const earlierAcc = earlier.filter((a) => a.isCorrect).length / earlier.length;
      const recentAcc = recent.filter((a) => a.isCorrect).length / recent.length;
      const delta = recentAcc - earlierAcc;
      trend = delta > 0.1 ? "up" : delta < -0.1 ? "down" : "stable";
    }

    if (hasActivity && band !== "notStarted") {
      if (!worstFlagCandidate || masteryScore < worstFlagCandidate.score) {
        worstFlagCandidate = { topicId: t.id, score: masteryScore };
      }
    }

    const richContent = t.richContent as unknown as TopicRichContent | null;
    const examWeight = richContent?.examWeight ?? "MEDIUM";

    const topicMastery: TopicMastery = {
      topicId: t.id,
      topicSlug: t.slug,
      chapterId: t.chapterId,
      chapterSlug: t.chapter.slug,
      title: t.title,
      order: t.order,
      masteryScore,
      band,
      icon,
      problemsAttempted: topicAttempts.length,
      accuracyRate,
      lastStudied: progress?.lastStudied?.toISOString() ?? null,
      timesReviewed: progress?.reviewCount ?? 0,
      trend,
      aiFlagged: false,
      estimatedMinutes: richContent?.learningTimeMinutes ?? 20,
      examWeight,
    };

    const chapterEntry = chapterMap.get(t.chapterId) ?? {
      chapterId: t.chapterId,
      chapterSlug: t.chapter.slug,
      title: t.chapter.title,
      order: t.chapter.order,
      topics: [],
    };
    chapterEntry.topics.push(topicMastery);
    chapterMap.set(t.chapterId, chapterEntry);
  }

  const chapters = Array.from(chapterMap.values()).sort((a, b) => a.order - b.order);

  if (worstFlagCandidate) {
    for (const chapter of chapters) {
      const topic = chapter.topics.find((t) => t.topicId === worstFlagCandidate!.topicId);
      if (topic) topic.aiFlagged = true;
    }
  }

  return chapters;
}
