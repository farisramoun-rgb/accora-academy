import { prisma } from "@/lib/prisma";
import { getTopicMasteryHeatmap } from "@/services/topic-mastery.service";
import { getExamReadiness } from "@/services/exam-readiness.service";
import { getActivityMetrics } from "@/services/activity.service";
import { getReadinessMetrics, getUserStats } from "@/services/progress.service";
import { getMockExamHistory } from "@/services/mock-exam-history.service";

const WEIGHT_VALUES = { LOW: 1, MEDIUM: 2, HIGH: 3 } as const;
const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30];

export type InsightType =
  | "criticalWeakness"
  | "improvement"
  | "paceWarning"
  | "readyToAdvance"
  | "spacedRepetition"
  | "mockReadiness";

export interface AIInsight {
  type: InsightType;
  icon: string;
  headline: string;
  details: string[];
  recommendation?: string;
}

export interface NextSession {
  title: string;
  reference: string;
  reason: string;
}

export interface AIInsightsPanel {
  insights: AIInsight[];
  nextSessions: NextSession[];
}

function isDueForReview(lastStudied: string | null, timesReviewed: number): boolean {
  if (!lastStudied) return false;
  const daysSince = Math.floor((Date.now() - new Date(lastStudied).getTime()) / 86400000);
  const interval = REVIEW_INTERVALS_DAYS[Math.min(timesReviewed, REVIEW_INTERVALS_DAYS.length - 1)];
  return daysSince >= interval;
}

/**
 * Rule-based insight engine, not a live LLM call — every "insight" here is a deterministic
 * condition over the same metrics already computed for the rest of the Progress page (topic
 * mastery, exam readiness, activity pace, mock history), phrased as natural-language cards.
 * Real numbers, scripted prose. Capped at 4 cards, prioritized by how actionable/urgent they are.
 */
export interface AIInsightsInput {
  userId: string;
  chapters: Awaited<ReturnType<typeof getTopicMasteryHeatmap>>;
  examReadiness: Awaited<ReturnType<typeof getExamReadiness>>;
  activity: Awaited<ReturnType<typeof getActivityMetrics>>;
  readiness: Awaited<ReturnType<typeof getReadinessMetrics>>;
  stats: Awaited<ReturnType<typeof getUserStats>>;
  mockHistory: Awaited<ReturnType<typeof getMockExamHistory>>;
  /** Shared question attempts when the caller already fetched them (the /api/progress loader) —
   *  spares the improvement-trend query below its own round-trip. */
  allAttempts?: {
    isCorrect: boolean;
    answeredAt: Date;
    question: { topicId: string | null };
  }[];
}

export async function getAIInsights(userId: string): Promise<AIInsightsPanel | null> {
  const [chapters, examReadiness, activity, readiness, stats, mockHistory] = await Promise.all([
    getTopicMasteryHeatmap(userId),
    getExamReadiness(userId),
    getActivityMetrics(userId),
    getReadinessMetrics(userId),
    getUserStats(userId),
    getMockExamHistory(userId),
  ]);

  return computeAIInsights({ userId, chapters, examReadiness, activity, readiness, stats, mockHistory });
}

/** Pure version (plus at most the one improvement-trend query, which needs attempts the heatmap
 *  doesn't retain) for callers that already computed every input in the same request — the
 *  /api/progress route. Re-running all six services from inside the insights call roughly
 *  tripled that route's query count and pushed it past the Workers subrequest budget. */
export async function computeAIInsights(input: AIInsightsInput): Promise<AIInsightsPanel | null> {
  const { userId, chapters, examReadiness, activity, readiness, stats, mockHistory } = input;

  if (!chapters) return null;

  const flat = chapters.flatMap((chapter, chapterIndex) =>
    chapter.topics.map((topic) => ({ chapterIndex, chapterTitle: chapter.title, topic }))
  );
  const totalWeight = flat.reduce((sum, f) => sum + WEIGHT_VALUES[f.topic.examWeight], 0);

  const insights: AIInsight[] = [];

  // 1. Critical weakness — worst topic under 40% that the student has actually engaged with.
  const weakCandidates = flat
    .filter((f) => f.topic.band !== "notStarted" && f.topic.masteryScore < 40)
    .sort((a, b) => a.topic.masteryScore - b.topic.masteryScore);
  const critical = weakCandidates[0];
  if (critical) {
    const weightShare = totalWeight > 0 ? Math.round((WEIGHT_VALUES[critical.topic.examWeight] / totalWeight) * 100) : null;
    insights.push({
      type: "criticalWeakness",
      icon: "⚠️",
      headline: `Your weakest area is ${critical.topic.title} — ${critical.topic.masteryScore}% mastery.`,
      details: [
        `You have attempted only ${critical.topic.problemsAttempted} problem${critical.topic.problemsAttempted === 1 ? "" : "s"} on this topic.`,
        ...(weightShare !== null ? [`This topic represents ~${weightShare}% of your exam blueprint.`] : []),
      ],
      recommendation: `Study ${critical.chapterTitle} — Topic ${critical.chapterIndex + 1}.${critical.topic.order} before your next mock.`,
    });
  }

  // 2. Improvement highlight — biggest accuracy gain among topics with enough attempts to trust.
  const improvableTopicIds = flat.filter((f) => f.topic.problemsAttempted >= 4).map((f) => f.topic.topicId);
  if (improvableTopicIds.length > 0) {
    const attempts =
      input.allAttempts ??
      (await prisma.questionAttempt.findMany({
        where: { userId, question: { topicId: { in: improvableTopicIds } } },
        select: { isCorrect: true, answeredAt: true, question: { select: { topicId: true } } },
        orderBy: { answeredAt: "asc" },
      }));
    const byTopic = new Map<string, typeof attempts>();
    for (const a of attempts) {
      const topicId = a.question.topicId;
      if (!topicId) continue;
      const list = byTopic.get(topicId) ?? [];
      list.push(a);
      byTopic.set(topicId, list);
    }
    let best: { topicId: string; title: string; from: number; to: number; days: number; delta: number } | null = null;
    for (const [topicId, list] of byTopic.entries()) {
      if (list.length < 4) continue;
      const mid = Math.floor(list.length / 2);
      const earlier = list.slice(0, mid);
      const recent = list.slice(mid);
      const fromAcc = Math.round((earlier.filter((a) => a.isCorrect).length / earlier.length) * 100);
      const toAcc = Math.round((recent.filter((a) => a.isCorrect).length / recent.length) * 100);
      const delta = toAcc - fromAcc;
      if (delta > 10 && (!best || delta > best.delta)) {
        const days = Math.max(1, Math.round((list[list.length - 1].answeredAt.getTime() - list[0].answeredAt.getTime()) / 86400000));
        const title = flat.find((f) => f.topic.topicId === topicId)?.topic.title ?? "this topic";
        best = { topicId, title, from: fromAcc, to: toAcc, days, delta };
      }
    }
    if (best) {
      const rate = best.delta / best.days;
      const daysTo85 = rate > 0 ? Math.ceil((85 - best.to) / rate) : null;
      insights.push({
        type: "improvement",
        icon: "📈",
        headline: `You are improving fastest on ${best.title}.`,
        details: [`Accuracy went from ${best.from}% to ${best.to}% in ${best.days} day${best.days === 1 ? "" : "s"}.`],
        recommendation:
          daysTo85 !== null && daysTo85 > 0 && best.to < 85
            ? `Keep the current pace — you will hit 85% in about ${daysTo85} more day${daysTo85 === 1 ? "" : "s"}.`
            : undefined,
      });
    }
  }

  // 3. Pace warning — projected material coverage by exam day at the current study pace.
  const daysLeft = readiness.examCountdown?.daysLeft ?? null;
  if (daysLeft !== null && daysLeft > 0 && stats.topicsCompleted > 0 && stats.totalTopics > 0) {
    const minutesPerTopic = (stats.totalStudyTime * 60) / stats.topicsCompleted;
    const currentDailyMinutes = activity.avgDailyMinutesThisWeek;
    if (minutesPerTopic > 0) {
      const impliedPacePerDay = currentDailyMinutes / minutesPerTopic;
      const projectedCompleted = Math.min(stats.totalTopics, stats.topicsCompleted + impliedPacePerDay * daysLeft);
      const projectedPercent = Math.round((projectedCompleted / stats.totalTopics) * 100);

      if (projectedPercent < 95) {
        const targetTopics = stats.totalTopics * 0.95;
        const requiredPacePerDay = (targetTopics - stats.topicsCompleted) / daysLeft;
        const requiredDailyMinutes = Math.round(requiredPacePerDay * minutesPerTopic);
        insights.push({
          type: "paceWarning",
          icon: "⏰",
          headline: `Your exam is in ${daysLeft} days.`,
          details: [
            `At your current pace (${currentDailyMinutes} min/day) you will complete ~${projectedPercent}% of the material by exam day.`,
          ],
          recommendation:
            requiredDailyMinutes > currentDailyMinutes
              ? `Increase to about ${requiredDailyMinutes} min/day to reach 95% coverage.`
              : undefined,
        });
      }
    }
  }

  // 4. Ready to advance — a chapter where every topic is fully mastered.
  const readyChapter = chapters.find((c) => c.topics.length > 0 && c.topics.every((t) => t.band === "mastered"));
  if (readyChapter) {
    insights.push({
      type: "readyToAdvance",
      icon: "🚀",
      headline: `You have mastered every topic in ${readyChapter.title}.`,
      details: [`All ${readyChapter.topics.length} topics are at 90%+ mastery.`],
      recommendation: "Move on to your next weakest chapter, or take a mock exam to confirm retention.",
    });
  }

  // 5. Spaced repetition reminder — a studied topic that's overdue for review.
  const dueTopic = flat.find((f) => isDueForReview(f.topic.lastStudied, f.topic.timesReviewed));
  if (dueTopic) {
    const daysSince = dueTopic.topic.lastStudied
      ? Math.floor((Date.now() - new Date(dueTopic.topic.lastStudied).getTime()) / 86400000)
      : null;
    insights.push({
      type: "spacedRepetition",
      icon: "🔁",
      headline: `${dueTopic.topic.title} is due for review.`,
      details: [daysSince !== null ? `Last studied ${daysSince} day${daysSince === 1 ? "" : "s"} ago.` : "Overdue for review."],
      recommendation: "A quick review now will lock in what you already learned.",
    });
  }

  // 6. Mock exam readiness — enough coverage, and no recent mock.
  if (examReadiness && examReadiness.blueprintCoveragePercent >= 60) {
    const lastMock = mockHistory.exams[mockHistory.exams.length - 1];
    const daysSinceLastMock = lastMock ? Math.floor((Date.now() - new Date(lastMock.date).getTime()) / 86400000) : null;
    if (!lastMock || (daysSinceLastMock !== null && daysSinceLastMock >= 7)) {
      insights.push({
        type: "mockReadiness",
        icon: "🎯",
        headline: lastMock
          ? `It's been ${daysSinceLastMock} days since your last mock exam.`
          : "You haven't taken a mock exam yet.",
        details: [`You've covered ${examReadiness.blueprintCoveragePercent}% of your exam blueprint.`],
        recommendation: "Take a mock exam now to check where you really stand.",
      });
    }
  }

  const prioritized = insights.slice(0, 4);

  const nextSessions: NextSession[] = [];
  for (const f of weakCandidates.slice(0, 3)) {
    nextSessions.push({
      title: f.topic.title,
      reference: `${f.chapterIndex + 1}.${f.topic.order}`,
      reason: f.topic.masteryScore < 30 ? "Critical gap" : f.topic.masteryScore < 40 ? "Weak area" : "Below passing",
    });
  }
  if (nextSessions.length < 3) {
    for (const f of flat) {
      if (nextSessions.length >= 3) break;
      if (nextSessions.some((s) => s.title === f.topic.title)) continue;
      if (isDueForReview(f.topic.lastStudied, f.topic.timesReviewed)) {
        nextSessions.push({ title: f.topic.title, reference: `${f.chapterIndex + 1}.${f.topic.order}`, reason: "Due for review" });
      }
    }
  }

  return { insights: prioritized, nextSessions };
}
