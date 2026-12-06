import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserEntitlement } from "@/services/entitlement.service";

function scoreBand(score: number): "red" | "orange" | "green" {
  if (score < 50) return "red";
  if (score < 70) return "orange";
  return "green";
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { searchParams } = new URL(request.url);
  const requestedSlug = searchParams.get("cert");

  const [allCertifications, profile, entitlement] = await Promise.all([
    prisma.certification.findMany({
      select: { id: true, name: true, slug: true, icon: true },
      orderBy: { name: "asc" },
    }),
    prisma.profile.findUnique({ where: { userId } }),
    getUserEntitlement(userId),
  ]);

  if (allCertifications.length === 0) {
    return NextResponse.json({ error: "No certifications available" }, { status: 404 });
  }

  const entitledCertIds = new Set(entitlement.grants.map((g) => g.certificationId));
  const entitledCertifications =
    entitlement.plan === "UNLIMITED"
      ? allCertifications
      : allCertifications.filter((c) => entitledCertIds.has(c.id));

  if (entitlement.plan !== "UNLIMITED" && entitledCertifications.length === 0) {
    return NextResponse.json({
      needsEntitlementSetup: true,
      plan: entitlement.plan,
      certifications: [],
      allCertifications,
    });
  }

  const trackedIds = profile?.certifications ?? [];
  const filtered =
    entitlement.plan === "UNLIMITED"
      ? entitledCertifications.filter((c) => trackedIds.includes(c.id))
      : entitledCertifications;
  const certifications = filtered.length > 0 ? filtered : entitledCertifications;

  const selectedSlug =
    requestedSlug && certifications.some((c) => c.slug === requestedSlug)
      ? requestedSlug
      : certifications[0].slug;

  const certification = await prisma.certification.findUnique({
    where: { slug: selectedSlug },
    include: {
      books: {
        orderBy: { order: "asc" },
        include: {
          chapters: {
            orderBy: { order: "asc" },
            include: {
              topics: {
                orderBy: { order: "asc" },
                include: { lessons: { select: { duration: true } } },
              },
              prerequisiteChapter: { select: { id: true, title: true } },
            },
          },
        },
      },
    },
  });

  if (!certification) {
    return NextResponse.json({ error: "Certification not found" }, { status: 404 });
  }

  // STARTER plan is entitled to exactly one book (section) within this certification.
  const grantForThisCert = entitlement.grants.find((g) => g.certificationId === certification.id);
  const entitledBookId = grantForThisCert?.bookId ?? null;
  const visibleBooks =
    entitlement.plan === "UNLIMITED" || !entitledBookId
      ? certification.books
      : certification.books.filter((b) => b.id === entitledBookId);

  const allChapters = visibleBooks.flatMap((b) => b.chapters);
  const allTopicIds = allChapters.flatMap((c) => c.topics.map((t) => t.id));

  const [progressRows, allWeakProgress, bookmarks, failedExamCount] = await Promise.all([
    prisma.studyProgress.findMany({
      where: { userId, topicId: { in: allTopicIds } },
    }),
    prisma.studyProgress.findMany({
      where: { userId, score: { not: null } },
      orderBy: { score: "asc" },
      take: 5,
      include: { topic: { include: { chapter: true } } },
    }),
    prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { topic: { include: { chapter: true } } },
    }),
    prisma.examAttempt.count({ where: { userId, passed: false } }),
  ]);

  const progressByTopic = new Map(progressRows.map((p) => [p.topicId, p]));

  const chapters = allChapters.map((chapter) => {
    const topics = chapter.topics.map((topic) => {
      const progress = progressByTopic.get(topic.id);
      const durationSeconds = topic.lessons.reduce((sum, l) => sum + (l.duration ?? 0), 0);
      return {
        id: topic.id,
        slug: topic.slug,
        title: topic.title,
        order: topic.order,
        durationMinutes: Math.round(durationSeconds / 60),
        status: progress?.status ?? "NOT_STARTED",
        score: progress?.score ?? null,
      };
    });
    const completed = topics.filter((t) => t.status === "COMPLETED" || t.status === "MASTERED").length;
    return {
      id: chapter.id,
      slug: chapter.slug,
      bookId: chapter.bookId,
      title: chapter.title,
      order: chapter.order,
      topics,
      completedCount: completed,
      totalCount: topics.length,
      prerequisiteChapterId: chapter.prerequisiteChapterId,
      prerequisiteTitle: chapter.prerequisiteChapter?.title ?? null,
      unlockThreshold: chapter.unlockThreshold,
    };
  });

  const percentByChapter = new Map(
    chapters.map((c) => [c.id, c.totalCount > 0 ? Math.round((c.completedCount / c.totalCount) * 100) : 0])
  );

  const chaptersWithLock = chapters.map((chapter) => {
    if (!chapter.prerequisiteChapterId || !chapter.unlockThreshold) {
      return { ...chapter, isLocked: false, currentPrerequisitePercent: null };
    }
    const prereqPercent = percentByChapter.get(chapter.prerequisiteChapterId) ?? 0;
    return {
      ...chapter,
      isLocked: prereqPercent < chapter.unlockThreshold,
      currentPrerequisitePercent: prereqPercent,
    };
  });

  const chaptersByBookId = new Map<string, typeof chaptersWithLock>();
  for (const chapter of chaptersWithLock) {
    const list = chaptersByBookId.get(chapter.bookId) ?? [];
    list.push(chapter);
    chaptersByBookId.set(chapter.bookId, list);
  }
  const books = visibleBooks.map((book) => ({
    id: book.id,
    title: book.title,
    order: book.order,
    chapters: chaptersByBookId.get(book.id) ?? [],
  }));

  const allTopics = chapters.flatMap((c) => c.topics);
  const topicsCompleted = allTopics.filter((t) => t.status === "COMPLETED" || t.status === "MASTERED").length;
  const topicsMastered = allTopics.filter((t) => t.status === "MASTERED").length;
  const totalTopics = allTopics.length;
  const scoredTopics = allTopics.filter((t) => t.score !== null);
  const avgScore =
    scoredTopics.length > 0
      ? Math.round(scoredTopics.reduce((sum, t) => sum + (t.score ?? 0), 0) / scoredTopics.length)
      : 0;
  const studyTimeMinutes = Math.round(
    progressRows.reduce((sum, p) => sum + p.timeSpent, 0) / 60
  );

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  const [todayProgress, weeklyCompleted] = await Promise.all([
    prisma.studyProgress.findMany({
      where: { userId, lastStudied: { gte: startOfToday } },
      select: { timeSpent: true },
    }),
    prisma.studyProgress.count({
      where: {
        userId,
        status: { in: ["COMPLETED", "MASTERED"] },
        lastStudied: { gte: startOfWeek },
      },
    }),
  ]);

  const dailyGoal = profile?.dailyGoal ?? 30;
  const weeklyGoal = profile?.weeklyGoal ?? 5;
  const dailyDone = todayProgress.reduce((sum, p) => sum + p.timeSpent, 0);
  const daysLeft = profile?.targetExamDate
    ? Math.ceil((profile.targetExamDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const weakAreas = allWeakProgress.map((p) => ({
    topicId: p.topicId,
    topicSlug: p.topic.slug,
    chapterId: p.topic.chapter.id,
    chapterSlug: p.topic.chapter.slug,
    title: p.topic.title,
    score: p.score ?? 0,
    band: scoreBand(p.score ?? 0),
  }));

  const suggestions: { title: string; description: string; href: string }[] = [];
  if (weakAreas.length > 0) {
    const weakest = weakAreas[0];
    suggestions.push({
      title: `Focus on ${weakest.title}`,
      description: `You scored ${Math.round(weakest.score)}% on ${weakest.title}. Review this topic.`,
      href: `/study/${weakest.chapterSlug}/${weakest.topicSlug}`,
    });
  }
  if (failedExamCount > 0) {
    suggestions.push({
      title: "Review Mistakes",
      description: `You have ${failedExamCount} exam attempt${failedExamCount === 1 ? "" : "s"} that didn't pass. Review them.`,
      href: "/exams",
    });
  }
  const notStartedCount = allTopics.filter((t) => t.status === "NOT_STARTED").length;
  if (notStartedCount > 0) {
    suggestions.push({
      title: "Keep Going",
      description: `${notStartedCount} topic${notStartedCount === 1 ? "" : "s"} left to start in ${certification.name}.`,
      href: "/study",
    });
  }

  return NextResponse.json({
    certifications,
    allCertifications,
    selectedSlug,
    plan: entitlement.plan,
    languages: entitlement.languages,
    certification: {
      id: certification.id,
      name: certification.name,
      slug: certification.slug,
      books,
    },
    stats: {
      topicsCompleted,
      totalTopics,
      studyTimeMinutes,
      avgScore,
      topicsMastered,
      overallProgressPercent: totalTopics > 0 ? Math.round((topicsCompleted / totalTopics) * 100) : 0,
    },
    studyPlan: {
      dailyGoal,
      dailyDone,
      dailyPercent: dailyGoal > 0 ? Math.min(100, Math.round((dailyDone / dailyGoal) * 100)) : 0,
      weeklyGoal,
      weeklyDone: weeklyCompleted,
      weeklyPercent: weeklyGoal > 0 ? Math.min(100, Math.round((weeklyCompleted / weeklyGoal) * 100)) : 0,
      targetExamDate: profile?.targetExamDate ?? null,
      daysLeft,
    },
    weakAreas,
    suggestions: suggestions.slice(0, 3),
    bookmarks: bookmarks.map((b) => ({
      id: b.id,
      topicId: b.topicId,
      topicSlug: b.topic.slug,
      chapterId: b.topic.chapter.id,
      chapterSlug: b.topic.chapter.slug,
      title: b.topic.title,
    })),
  });
}
