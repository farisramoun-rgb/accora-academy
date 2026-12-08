import { getTopicMasteryHeatmap, type ChapterMastery } from "@/services/topic-mastery.service";

export interface PlanTask {
  title: string;
  reference: string;
  minutes: number;
  label: string | null;
  href: string;
}

export interface TodaysPlan {
  tasks: PlanTask[];
  totalMinutes: number;
  examDaysLeft: number | null;
}

const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30];
const MAX_TASKS = 4;

function isDueForReview(lastStudied: string | null, timesReviewed: number): boolean {
  if (!lastStudied) return false;
  const daysSince = Math.floor((Date.now() - new Date(lastStudied).getTime()) / 86400000);
  const interval = REVIEW_INTERVALS_DAYS[Math.min(timesReviewed, REVIEW_INTERVALS_DAYS.length - 1)];
  return daysSince >= interval;
}

/**
 * "Today's Plan" is a deterministic, rule-based recommender — not a real AI model, despite the
 * "AI-generated" label in the UI copy. Priority order: weakest topics first (worst mastery
 * score, capped at 2), then a targeted practice-exam recommendation on the weakest chapter,
 * then topics due for spaced-repetition review, capped at 4 tasks total so it stays actionable.
 * Falls back to "get started" tasks for a brand-new student with nothing weak or due yet.
 */
export async function getTodaysPlan(userId: string, examDaysLeft: number | null): Promise<TodaysPlan | null> {
  const chapters = await getTopicMasteryHeatmap(userId);
  return computeTodaysPlan(chapters, examDaysLeft);
}

/** Pure version for callers that already computed the mastery heatmap in the same request
 *  (the /api/progress route) — avoids re-running the whole heatmap just for the plan. */
export function computeTodaysPlan(
  chapters: ChapterMastery[] | null,
  examDaysLeft: number | null
): TodaysPlan | null {
  if (!chapters) return null;

  const flat = chapters.flatMap((chapter, chapterIndex) =>
    chapter.topics.map((topic) => ({ chapterIndex, chapterTitle: chapter.title, topic }))
  );

  const tasks: PlanTask[] = [];
  const usedTopicIds = new Set<string>();

  const weakCandidates = flat
    .filter((f) => f.topic.band === "weak" || f.topic.band === "critical")
    .sort((a, b) => a.topic.masteryScore - b.topic.masteryScore)
    .slice(0, 2);

  for (const f of weakCandidates) {
    tasks.push({
      title: f.topic.title,
      reference: `${f.chapterIndex + 1}.${f.topic.order}`,
      minutes: f.topic.estimatedMinutes,
      label: "❌ Weak",
      href: `/study/${f.topic.chapterSlug}/${f.topic.topicSlug}`,
    });
    usedTopicIds.add(f.topic.topicId);
  }

  if (weakCandidates.length > 0) {
    const weakest = weakCandidates[0];
    const problemCount = 20;
    tasks.push({
      title: `Practice: ${weakest.chapterTitle} (${problemCount} problems)`,
      reference: "",
      minutes: Math.round(problemCount * 1.5),
      label: null,
      href: `/exams/generate?type=PRACTICE&topics=${weakest.topic.topicId}`,
    });
  }

  const dueCandidates = flat.filter(
    (f) => !usedTopicIds.has(f.topic.topicId) && isDueForReview(f.topic.lastStudied, f.topic.timesReviewed)
  );
  for (const f of dueCandidates) {
    if (tasks.length >= MAX_TASKS) break;
    tasks.push({
      title: f.topic.title,
      reference: `${f.chapterIndex + 1}.${f.topic.order}`,
      minutes: Math.round(f.topic.estimatedMinutes / 2),
      label: "Due for review",
      href: `/study/${f.topic.chapterSlug}/${f.topic.topicSlug}`,
    });
    usedTopicIds.add(f.topic.topicId);
  }

  if (tasks.length === 0) {
    const notStarted = flat
      .filter((f) => f.topic.band === "notStarted")
      .sort((a, b) => a.chapterIndex - b.chapterIndex || a.topic.order - b.topic.order)
      .slice(0, 3);
    for (const f of notStarted) {
      tasks.push({
        title: f.topic.title,
        reference: `${f.chapterIndex + 1}.${f.topic.order}`,
        minutes: f.topic.estimatedMinutes,
        label: null,
        href: `/study/${f.topic.chapterSlug}/${f.topic.topicSlug}`,
      });
    }
  }

  return {
    tasks: tasks.slice(0, MAX_TASKS),
    totalMinutes: tasks.slice(0, MAX_TASKS).reduce((sum, t) => sum + t.minutes, 0),
    examDaysLeft,
  };
}
