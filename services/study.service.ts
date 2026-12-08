import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { invalidateServerCache, withServerCache } from "@/lib/server-cache";
import { checkAndAwardAchievements } from "@/services/progress.service";
import { normalizeRichContent } from "@/lib/rich-content-adapter";
import type { Certification, Chapter, Topic } from "@/types/progress";

export interface ChapterLockStatus {
  isLocked: boolean;
  prerequisiteChapterId: string | null;
  prerequisiteTitle: string | null;
  requiredPercent: number | null;
  currentPercent: number | null;
}

export async function getChapterLockStatus(
  userId: string,
  chapterId: string,
  known?: { prerequisiteChapterId: string | null; unlockThreshold: number | null; prerequisiteTitle: string | null }
): Promise<ChapterLockStatus> {
  // Callers that already loaded the chapter (e.g. the topic route's `chapter` include) pass
  // `known`, which skips the chapter round-trip entirely — most chapters have no prerequisite.
  let prerequisiteChapterId: string | null;
  let unlockThreshold: number | null;
  let prerequisiteTitle: string | null;

  if (known) {
    ({ prerequisiteChapterId, unlockThreshold, prerequisiteTitle } = known);
  } else {
    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { prerequisiteChapter: { select: { id: true, title: true } } },
    });
    if (!chapter) {
      return { isLocked: false, prerequisiteChapterId: null, prerequisiteTitle: null, requiredPercent: null, currentPercent: null };
    }
    prerequisiteChapterId = chapter.prerequisiteChapterId;
    unlockThreshold = chapter.unlockThreshold;
    prerequisiteTitle = chapter.prerequisiteChapter?.title ?? null;
  }

  if (!prerequisiteChapterId || !unlockThreshold) {
    return { isLocked: false, prerequisiteChapterId: null, prerequisiteTitle: null, requiredPercent: null, currentPercent: null };
  }

  // One count of prerequisite topics + one of the user's completed ones, in parallel, instead of
  // fetching every prerequisite topic id and counting in JS.
  const [totalCount, completedCount] = await Promise.all([
    prisma.topic.count({ where: { chapterId: prerequisiteChapterId } }),
    prisma.studyProgress.count({
      where: {
        userId,
        status: { in: ["COMPLETED", "MASTERED"] },
        topic: { chapterId: prerequisiteChapterId },
      },
    }),
  ]);

  const currentPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    isLocked: currentPercent < unlockThreshold,
    prerequisiteChapterId,
    prerequisiteTitle,
    requiredPercent: unlockThreshold,
    currentPercent,
  };
}

export async function getCertifications(): Promise<Certification[]> {
  // Public catalogue data — identical for every visitor. Cached per isolate so repeat calls
  // (study page, chapter expansion) don't re-run the deep include.
  return withServerCache("certifications:all", 60_000, async () => {
    const certifications = await prisma.certification.findMany({
      include: {
        books: {
          include: {
            chapters: {
              include: {
                topics: {
                  include: {
                    lessons: true,
                  },
                },
              },
              orderBy: { order: "asc" },
            },
          },
          orderBy: { order: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });
    return certifications.map((c) => ({
      ...c,
      chapters: c.books.flatMap((b) => b.chapters),
    })) as unknown as Certification[];
  });
}

export async function getCertificationBySlug(slug: string) {
  const certification = await prisma.certification.findUnique({
    where: { slug },
    include: {
      books: {
        include: {
          chapters: {
            include: {
              topics: {
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!certification) return null;
  return {
    ...certification,
    chapters: certification.books.flatMap((b) => b.chapters),
  };
}

const CHAPTER_INCLUDE = {
  topics: {
    orderBy: { order: "asc" as const },
  },
  attachments: {
    orderBy: { order: "asc" as const },
  },
  certification: true,
  book: true,
};

export async function getChapterById(chapterId: string) {
  return prisma.chapter.findUnique({
    where: { id: chapterId },
    include: CHAPTER_INCLUDE,
  });
}

/** Chapter.slug is only unique per-certification (not globally) â€” with only a handful of real
 *  certifications today a bare slug lookup is unambiguous in practice, so this doesn't require
 *  a certification segment in the URL too. If that stops being true, disambiguate by adding one. */
export async function getChapterBySlug(slug: string) {
  return withServerCache(`chapter-slug:${slug}`, 30_000, () =>
    prisma.chapter.findFirst({
      where: { slug },
      include: CHAPTER_INCLUDE,
    })
  );
}

const TOPIC_INCLUDE = {
  lessons: {
    orderBy: { order: "asc" as const },
  },
  attachments: {
    orderBy: { order: "asc" as const },
  },
  chapter: {
    include: {
      certification: true,
      book: true,
      prerequisiteChapter: { select: { id: true, title: true } },
    },
  },
};

export async function getTopicById(topicId: string) {
  return prisma.topic.findUnique({
    where: { id: topicId },
    include: TOPIC_INCLUDE,
  });
}

/** Topic.slug is only unique within its chapter, and Chapter.slug is only unique within its
 *  certification â€” so resolving purely by (chapterSlug, topicSlug) could in theory match the
 *  wrong chapter if two certifications happen to reuse the same chapter slug. Guards against
 *  that by requiring the topic to belong to ONE of the chapters matching chapterSlug, rather
 *  than trusting the first chapter match alone. */
export async function getTopicBySlugs(chapterSlug: string, topicSlug: string) {
  // Single query: the topic must belong to a chapter with this slug, which is exactly what the
  // previous two-step lookup (find chapters by slug, then topics in those chapter ids) enforced.
  const topic = await prisma.topic.findFirst({
    where: { slug: topicSlug, chapter: { slug: chapterSlug } },
    include: TOPIC_INCLUDE,
  });
  if (!topic) return null;

  return { ...topic, richContent: normalizeRichContent(topic.richContent) };
}

export async function getUserProgress(userId: string) {
  return prisma.studyProgress.findMany({
    where: { userId },
    include: {
      topic: {
        include: {
          chapter: {
            include: { certification: true },
          },
        },
      },
    },
    orderBy: { lastStudied: "desc" },
  });
}

export async function updateStudyProgress(
  userId: string,
  topicId: string,
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "MASTERED",
  timeSpent: number = 0
) {
  const progress = await prisma.studyProgress.upsert({
    where: {
      userId_topicId: { userId, topicId },
    },
    update: {
      status,
      timeSpent: { increment: timeSpent },
      lastStudied: new Date(),
      score: status === "COMPLETED" ? 100 : status === "MASTERED" ? 100 : undefined,
    },
    create: {
      userId,
      topicId,
      status,
      timeSpent,
      lastStudied: new Date(),
      score: status === "COMPLETED" ? 100 : undefined,
    },
  });

  if (status === "COMPLETED" || status === "MASTERED") {
    await checkAndAwardAchievements(userId);
  }

  invalidateServerCache(`dashboard:${userId}`);
  invalidateServerCache(`dashboard-summary:${userId}`);
  invalidateServerCache(`progress:${userId}`);
  invalidateServerCache(`overview:${userId}:`);

  return progress;
}

export async function getBookmarks(userId: string) {
  return prisma.bookmark.findMany({
    where: { userId },
    include: {
      topic: {
        include: {
          chapter: {
            include: { certification: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function toggleBookmark(userId: string, topicId: string) {
  const existing = await prisma.bookmark.findUnique({
    where: {
      userId_topicId: { userId, topicId },
    },
  });

  if (existing) {
    await prisma.bookmark.delete({
      where: { id: existing.id },
    });
    return false;
  }

  await prisma.bookmark.create({
    data: { userId, topicId },
  });
  return true;
}

export async function getNotes(userId: string, topicId?: string) {
  return prisma.note.findMany({
    where: {
      userId,
      ...(topicId ? { topicId } : {}),
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function createNote(
  userId: string,
  data: { title: string; content: string; topicId?: string }
) {
  return prisma.note.create({
    data: {
      userId,
      ...data,
    },
  });
}

export async function updateNote(
  noteId: string,
  userId: string,
  data: { title?: string; content?: string }
) {
  return prisma.note.updateMany({
    where: { id: noteId, userId },
    data,
  });
}

export async function deleteNote(noteId: string, userId: string) {
  return prisma.note.deleteMany({
    where: { id: noteId, userId },
  });
}
