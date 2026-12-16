import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";
import { routeErrorResponse } from "@/lib/api-error";
import { getUserEntitlement } from "@/services/entitlement.service";
import { cacheApiGet, cacheApiPut, getServerCache, setServerCache } from "@/lib/server-cache";

function scoreBand(score: number): "red" | "orange" | "green" {
  if (score < 50) return "red";
  if (score < 70) return "orange";
  return "green";
}

/**
 * The curriculum tree (certification -> books -> chapters -> topics -> lesson durations) is
 * static content that changes only when an admin edits it. It is cached per isolate for a minute.
 * A 60 s window keeps admin edits effectively immediate while letting repeat views (the common
 * case) skip the queries entirely.
 *
 * Built from flat selects joined in memory, NOT a deep Prisma include: measured locally, the
 * nested include took 23.6 s (the Neon HTTP adapter runs it as well over a hundred sequential
 * queries — one per parent row per relation), which blows past the Workers free plan's
 * 50-subrequest limit and fails every cold request with 1101. The flat version is five queries
 * (~0.8 s locally) and assembles the identical shape.
 */
async function loadCertificationTree(cert: { id: string; name: string; slug: string }) {
  const [books, chapters] = await Promise.all([
    prisma.book.findMany({
      where: { certificationId: cert.id },
      orderBy: { order: "asc" },
      select: { id: true, title: true, order: true },
    }),
    prisma.chapter.findMany({
      where: { certificationId: cert.id },
      orderBy: { order: "asc" },
      select: {
        id: true,
        title: true,
        slug: true,
        order: true,
        bookId: true,
        prerequisiteChapterId: true,
        unlockThreshold: true,
      },
    }),
  ]);

  const chapterIds = chapters.map((c) => c.id);
  const topics =
    chapterIds.length > 0
      ? await prisma.topic.findMany({
          where: { chapterId: { in: chapterIds } },
          orderBy: { order: "asc" },
          select: { id: true, title: true, slug: true, order: true, chapterId: true },
        })
      : [];

  const lessons =
    topics.length > 0
      ? await prisma.lesson.findMany({
          where: { topicId: { in: topics.map((t) => t.id) } },
          select: { topicId: true, duration: true },
        })
      : [];

  const lessonsByTopic = new Map<string, { duration: number | null }[]>();
  for (const lesson of lessons) {
    const list = lessonsByTopic.get(lesson.topicId) ?? [];
    list.push({ duration: lesson.duration });
    lessonsByTopic.set(lesson.topicId, list);
  }

  const topicsByChapter = new Map<string, (typeof topics)[number][]>();
  for (const topic of topics) {
    const list = topicsByChapter.get(topic.chapterId) ?? [];
    list.push(topic);
    topicsByChapter.set(topic.chapterId, list);
  }

  const chapterTitleById = new Map(chapters.map((c) => [c.id, c.title]));
  const chaptersByBook = new Map<string, typeof chapters>();
  for (const chapter of chapters) {
    const list = chaptersByBook.get(chapter.bookId) ?? [];
    list.push(chapter);
    chaptersByBook.set(chapter.bookId, list);
  }

  return {
    ...cert,
    books: books.map((book) => ({
      ...book,
      chapters: (chaptersByBook.get(book.id) ?? []).map((chapter) => ({
        ...chapter,
        prerequisiteChapter: chapter.prerequisiteChapterId
          ? { id: chapter.prerequisiteChapterId, title: chapterTitleById.get(chapter.prerequisiteChapterId) ?? "" }
          : null,
        topics: (topicsByChapter.get(chapter.id) ?? []).map((topic) => ({
          ...topic,
          lessons: lessonsByTopic.get(topic.id) ?? [],
        })),
      })),
    })),
  };
}

type CertificationTree = Awaited<ReturnType<typeof loadCertificationTree>>;

const TREE_CACHE_TTL_MS = 60_000;
const treeCache = new Map<string, { value: NonNullable<CertificationTree>; expiresAt: number }>();

/** Colo-level cache (survives isolate churn, unlike the Map above): at this app's traffic level
 *  most requests land on a fresh isolate, so a per-isolate cache alone almost never hits. The
 *  tree is static catalog content — no user data — so the Cache API is safe here. Keyed by slug
 *  on a synthetic origin that only this Worker ever reads or writes. */
function treeCacheRequest(slug: string): Request {
  return new Request(`https://accora-tree.internal/${slug}`);
}

/** Cloudflare's per-colo cache (not in the standard DOM CacheStorage typing). */
function treeCacheStore(): Cache | undefined {
  if (typeof caches === "undefined") return undefined;
  return (caches as unknown as { default?: Cache }).default;
}

async function getCertificationTree(
  cert: { id: string; name: string; slug: string }
): Promise<CertificationTree> {
  const cached = treeCache.get(cert.slug);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const store = treeCacheStore();
  if (store) {
    try {
      const hit = await store.match(treeCacheRequest(cert.slug));
      if (hit) {
        const value = (await hit.json()) as NonNullable<CertificationTree>;
        if (treeCache.size > 100) treeCache.clear();
        treeCache.set(cert.slug, { value, expiresAt: Date.now() + TREE_CACHE_TTL_MS });
        return value;
      }
    } catch {
      // Cache API unavailable — fall through to the database.
    }
  }

  const value = await loadCertificationTree(cert);
  if (value) {
    if (treeCache.size > 100) treeCache.clear();
    treeCache.set(cert.slug, { value, expiresAt: Date.now() + TREE_CACHE_TTL_MS });

    if (store) {
      try {
        await store.put(
          treeCacheRequest(cert.slug),
          new Response(JSON.stringify(value), {
            headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
          })
        );
      } catch {
        // Best-effort: the isolate cache above still applies.
      }
    }
  }
  return value;
}

async function handleOverview(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { searchParams } = new URL(request.url);
  const requestedSlug = searchParams.get("cert");

  // Response-level cache: the study page is reloaded often and this route builds a large tree.
  // 20 s is short enough that progress edits feel immediate, long enough to absorb repeat loads.
  const cacheKey = `overview:${userId}:${requestedSlug ?? "default"}`;
  const cachedOverview = getServerCache<Record<string, unknown>>(cacheKey);
  if (cachedOverview) return NextResponse.json(cachedOverview);

  // Colo layer: survives isolate churn within the same 20 s TTL window (writes invalidate the
  // Map keys this isolate knows; other isolates' entries simply expire).
  const coloOverview = await cacheApiGet<Record<string, unknown>>(cacheKey);
  if (coloOverview) {
    setServerCache(cacheKey, coloOverview, 20_000);
    return NextResponse.json(coloOverview);
  }

  const [allCertifications, profile, entitlement] = await Promise.all([
    prisma.certification.findMany({
      where: visibleCertificationWhere,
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
    const setupPayload = {
      needsEntitlementSetup: true,
      plan: entitlement.plan,
      certifications: [],
      allCertifications,
    };
    setServerCache(cacheKey, setupPayload, 20_000);
    await cacheApiPut(cacheKey, setupPayload, 20_000);
    return NextResponse.json(setupPayload);
  }

  const trackedIds = profile?.certifications ?? [];
  const filtered =
    entitlement.plan === "UNLIMITED"
      ? entitledCertifications.filter((c) => trackedIds.includes(c.id))
      : entitledCertifications;
  const certifications = filtered.length > 0 ? filtered : entitledCertifications;

  const selectedCert =
    (requestedSlug && certifications.find((c) => c.slug === requestedSlug)) || certifications[0];
  const selectedSlug = selectedCert.slug;

  const certification = await getCertificationTree(selectedCert);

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

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  // One query for all of the user's progress replaces the previous three (per-topic rows, today,
  // and this week) — every row is small, and the dashboard's per-request CPU budget cannot afford
  // repeated round-trips.
  const [progressRows, allWeakProgress, bookmarks, failedExamCount] = await Promise.all([
    prisma.studyProgress.findMany({
      where: { userId },
      select: { topicId: true, status: true, score: true, timeSpent: true, lastStudied: true },
    }),
    prisma.studyProgress.findMany({
      where: { userId, score: { not: null } },
      orderBy: { score: "asc" },
      take: 5,
      select: {
        topicId: true,
        score: true,
        topic: { select: { slug: true, title: true, chapter: { select: { id: true, slug: true } } } },
      },
    }),
    prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        topicId: true,
        topic: { select: { slug: true, title: true, chapter: { select: { id: true, slug: true } } } },
      },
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

  // Derived from the single progress fetch above instead of two more queries.
  const todayProgress = progressRows.filter(
    (p) => p.lastStudied && p.lastStudied >= startOfToday
  );
  const weeklyCompleted = progressRows.filter(
    (p) =>
      (p.status === "COMPLETED" || p.status === "MASTERED") &&
      p.lastStudied &&
      p.lastStudied >= startOfWeek
  ).length;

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

  const payload = {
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
  };

  setServerCache(cacheKey, payload, 20_000);
  await cacheApiPut(cacheKey, payload, 20_000);
  return NextResponse.json(payload);
}

/** Retries with the same backed-off policy as the shared cache (lib/server-cache.ts): on a cold
 *  isolate with the database waking up, first-attempt Neon fetches can fail in a burst
 *  (observed live as intermittent 1101s that left the study page on its "No courses available"
 *  empty state). Each attempt re-checks the response caches first, so a concurrent success is
 *  reused instead of recomputed. */
export async function GET(request: NextRequest) {
  const delays = [350, 1500];
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await handleOverview(request);
    } catch (error) {
      lastError = error;
      const delayMs = delays[attempt];
      if (delayMs !== undefined) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return routeErrorResponse(lastError);
}
