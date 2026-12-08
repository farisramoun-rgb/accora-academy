import { prisma } from "@/lib/prisma";
import { getAccessibleTopicIds } from "@/services/entitlement.service";
import { getUserStats } from "@/services/progress.service";
import type { UserStats } from "@/types/user";
import { getTopicMasteryHeatmap, type ChapterMastery } from "@/services/topic-mastery.service";
import type { AchievementType } from "@prisma/client";

const PASSING_SCORE = 75;

interface AchievementDef {
  type: AchievementType;
  icon: string;
  title: string;
  description: string;
}

const CATALOG: AchievementDef[] = [
  { type: "STREAK_7", icon: "🔥", title: "7-Day Streak", description: "Studied 7 days in a row" },
  { type: "TOPICS_50", icon: "📚", title: "First 50 Topics", description: "Completed 50 topics" },
  { type: "TOPIC_MASTERED", icon: "✅", title: "Topic Master", description: "Reached 90%+ mastery on a topic" },
  { type: "PROBLEMS_1000", icon: "🎯", title: "1,000 Problems", description: "Solved 1,000 practice problems" },
  { type: "FIRST_MOCK_EXAM", icon: "📊", title: "First Mock Exam", description: "Completed your first full mock exam" },
  { type: "MOCK_PASS", icon: "🏆", title: "Passing Score", description: "Score 75%+ on a mock exam" },
  { type: "MOCK_SPEED", icon: "⚡", title: "Speed Demon", description: "Complete a full mock exam under 3 hours" },
  { type: "HALFWAY_TOPICS", icon: "📖", title: "Halfway There", description: "Complete 50% of your certification's topics" },
  { type: "ALL_TOPICS_MASTERED", icon: "🎓", title: "Certification Champion", description: "Complete all topics in your certification" },
];

export interface AchievementDisplay extends AchievementDef {
  unlocked: boolean;
  progressLabel?: string;
}

export interface Milestone {
  label: string;
  current: number;
  target: number;
  unit: string;
}

export interface MockPassMilestone {
  bestScore: number | null;
  passingScore: number;
  almost: boolean;
}

export interface AchievementsPanel {
  completed: AchievementDisplay[];
  locked: AchievementDisplay[];
  milestones: Milestone[];
  mockPassMilestone: MockPassMilestone;
}

function nextTier(current: number, tiers: number[], cap?: number): number {
  const capped = cap !== undefined ? [...tiers.filter((t) => t < cap), cap] : tiers;
  return capped.find((t) => t > current) ?? capped[capped.length - 1] ?? current;
}

/**
 * Achievement badges + milestone progress bars. Round-number tiers (50 topics, 1,000
 * problems, etc.) are fixed absolute thresholds — legitimate gamification targets regardless
 * of catalog size — while "Halfway"/"Champion" are scaled to the student's own entitled topic
 * count rather than a hardcoded number, so they mean something on any certification's real size.
 */
export interface AchievementsPanelInput {
  accessibleTopicCount: number;
  awarded: { type: string }[];
  streak: number;
  stats: UserStats;
  problemsSolvedCount: number;
  mockAttempts: { score: number; timeTaken: number | null }[];
  chapters: ChapterMastery[] | null;
}

export async function getAchievementsPanel(userId: string): Promise<AchievementsPanel | null> {
  const accessibleTopicIds = await getAccessibleTopicIds(userId);
  if (accessibleTopicIds.length === 0) return null;

  const [awarded, user, stats, problemsSolvedCount, mockAttempts, chapters] = await Promise.all([
    prisma.achievement.findMany({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { streak: true } }),
    getUserStats(userId),
    prisma.questionAttempt.count({ where: { userId, question: { topicId: { in: accessibleTopicIds } } } }),
    prisma.examAttempt.findMany({
      where: { userId, exam: { examType: "MOCK" } },
      select: { score: true, timeTaken: true },
    }),
    getTopicMasteryHeatmap(userId),
  ]);

  return computeAchievementsPanel({
    accessibleTopicCount: accessibleTopicIds.length,
    awarded,
    streak: user?.streak ?? 0,
    stats,
    problemsSolvedCount,
    mockAttempts,
    chapters,
  });
}

/** Pure version for callers that already computed stats and the mastery heatmap in the same
 *  request (the /api/progress route) — the panel needs nothing beyond those plus two counts. */
export function computeAchievementsPanel(input: AchievementsPanelInput): AchievementsPanel | null {
  const { stats, problemsSolvedCount, mockAttempts, chapters } = input;
  if (input.accessibleTopicCount === 0) return null;

  const awardedTypes = new Set(input.awarded.map((a) => a.type));
  const bestMockScore = mockAttempts.length > 0 ? Math.round(Math.max(...mockAttempts.map((a) => a.score))) : null;
  const bestTopicScore = chapters ? Math.max(0, ...chapters.flatMap((c) => c.topics.map((t) => t.masteryScore))) : 0;
  const halfwayTarget = Math.ceil(stats.totalTopics * 0.5);

  function progressFor(type: AchievementType): string | undefined {
    switch (type) {
      case "STREAK_7":
        return `${input.streak}/7 days`;
      case "TOPICS_50":
        return `${stats.topicsCompleted}/50 topics`;
      case "PROBLEMS_1000":
        return `${problemsSolvedCount}/1,000 problems`;
      case "TOPIC_MASTERED":
        return `Best: ${bestTopicScore}% (need 90%)`;
      case "MOCK_PASS":
        return bestMockScore !== null ? `Best: ${bestMockScore}% (need ${PASSING_SCORE}%)` : "No mock exams yet";
      case "HALFWAY_TOPICS":
        return `${stats.topicsCompleted}/${halfwayTarget} topics`;
      case "ALL_TOPICS_MASTERED":
        return stats.totalTopics > 0 ? `${stats.topicsCompleted}/${stats.totalTopics} topics` : undefined;
      default:
        return undefined;
    }
  }

  const completed: AchievementDisplay[] = [];
  const locked: AchievementDisplay[] = [];
  for (const def of CATALOG) {
    const unlocked = awardedTypes.has(def.type);
    const display: AchievementDisplay = { ...def, unlocked, progressLabel: unlocked ? undefined : progressFor(def.type) };
    (unlocked ? completed : locked).push(display);
  }

  const currentStreak = input.streak;
  const milestones: Milestone[] = [
    {
      label: "Topics completed",
      current: stats.topicsCompleted,
      target: nextTier(stats.topicsCompleted, [10, 50, 100, 150, 250, 500, 1000], stats.totalTopics),
      unit: "topics",
    },
    {
      label: "Problems solved",
      current: problemsSolvedCount,
      target: nextTier(problemsSolvedCount, [100, 500, 1000, 2000, 5000, 10000]),
      unit: "problems",
    },
    {
      label: `${nextTier(currentStreak, [7, 14, 30, 60, 100, 365])}-day streak`,
      current: currentStreak,
      target: nextTier(currentStreak, [7, 14, 30, 60, 100, 365]),
      unit: "days",
    },
  ];

  const mockPassMilestone: MockPassMilestone = {
    bestScore: bestMockScore,
    passingScore: PASSING_SCORE,
    almost: bestMockScore !== null && bestMockScore < PASSING_SCORE && bestMockScore >= PASSING_SCORE - 10,
  };

  return { completed, locked, milestones, mockPassMilestone };
}
