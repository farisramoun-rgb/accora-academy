import { prisma } from "@/lib/prisma";
import { canAccessCertification, getUserEntitlement } from "@/services/entitlement.service";
import type { Prisma } from "@prisma/client";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** The full set of published MCQ question IDs this user's plan entitles them to draw
 *  practice questions from for a certification — scoped to their entitled section for
 *  Starter, and capped at the plan's flat question-pool ceiling (if any). This is the
 *  single source of truth "Total problems accessible" is computed from. */
export async function getAccessibleQuestionIds(userId: string, certificationId: string): Promise<string[]> {
  const hasAccess = await canAccessCertification(userId, certificationId);
  if (!hasAccess) return [];

  const entitlement = await getUserEntitlement(userId);

  let topicFilter: string[] | undefined;
  if (entitlement.certAccessType === "SECTION") {
    const grant = entitlement.grants.find((g) => g.certificationId === certificationId);
    if (!grant?.bookId) return [];
    const topics = await prisma.topic.findMany({
      where: { chapter: { bookId: grant.bookId } },
      select: { id: true },
    });
    topicFilter = topics.map((t) => t.id);
  }

  const questions = await prisma.question.findMany({
    where: {
      certificationId,
      isPublished: true,
      type: "MCQ",
      ...(topicFilter ? { topicId: { in: topicFilter } } : {}),
    },
    select: { id: true },
    orderBy: { id: "asc" },
  });

  let ids = questions.map((q) => q.id);
  if (entitlement.questionPoolCap !== null) {
    ids = ids.slice(0, entitlement.questionPoolCap);
  }
  return ids;
}

export async function getPoolSize(userId: string, certificationId: string): Promise<number> {
  const ids = await getAccessibleQuestionIds(userId, certificationId);
  return ids.length;
}

export async function sampleQuestions(
  userId: string,
  opts: { certificationId: string; count: number; topicIds?: string[]; difficulty?: string }
) {
  const accessibleIds = await getAccessibleQuestionIds(userId, opts.certificationId);
  if (accessibleIds.length === 0) return [];

  const where: Prisma.QuestionWhereInput = { id: { in: accessibleIds } };
  if (opts.topicIds?.length) where.topicId = { in: opts.topicIds };
  if (opts.difficulty && opts.difficulty !== "MIXED") where.difficulty = opts.difficulty;

  const eligible = await prisma.question.findMany({ where });
  return shuffle(eligible).slice(0, opts.count);
}
