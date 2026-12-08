import { prisma } from "@/lib/prisma";
import { PLANS, type PlanType } from "@/lib/stripe";
import { invalidateServerCache, withServerCache } from "@/lib/server-cache";

export interface EntitlementGrant {
  certificationId: string;
  bookId: string | null;
}

export interface EntitlementInfo {
  plan: PlanType;
  certAccessType: "SECTION" | "FULL_CERT" | "ALL";
  maxCertifications: number | null;
  languages: readonly string[];
  tts: boolean;
  offlineAccess: boolean;
  questionPoolCap: number | null;
  customQuizBuilder: boolean;
  problemReview: boolean;
  mockExamAccessCount: number | null;
  mockExamRetakes: number | null;
  adaptiveDifficulty: boolean;
  topicBreakdown: boolean;
  passProbability: boolean;
  ticketPriority: "NORMAL" | "HIGH";
  dedicatedAgent: boolean;
  aiMessagesPerMonth: number | null;
  aiMessagesWindow: "day" | "month";
  topicPreviewLimit: number | null;
  grants: EntitlementGrant[];
}

/**
 * Entitlement resolution is cached through the shared two-layer cache (lib/server-cache.ts):
 * a page load fans out into several API requests (/api/dashboard, /api/entitlements,
 * /api/study/overview, ...) and each of them independently resolved the user's subscription +
 * role + grants — three database round-trips apiece. On the Workers free tier every request has
 * only 10 ms of CPU, so that repeated work is the difference between responding and being killed.
 * 15 s of staleness is invisible in practice; write paths below invalidate the entry immediately.
 */
const ENTITLEMENT_CACHE_TTL_MS = 15_000;

/** The resolved accessible-topic list is a pure function of the entitlement plus published
 *  content, so it can be cached a little longer than the entitlement itself. Several dashboard
 *  requests ask for it on every page load; without this each one re-ran the topic query (and, for
 *  preview-limited plans, one ordered-topic query per book). */
const ACCESSIBLE_TOPICS_TTL_MS = 60_000;

export function invalidateEntitlementCache(userId: string): void {
  invalidateServerCache(`entitlement:${userId}`);
  invalidateServerCache(`accessible-topics:${userId}`);
}

export async function getUserEntitlement(userId: string): Promise<EntitlementInfo> {
  return withServerCache(`entitlement:${userId}`, ENTITLEMENT_CACHE_TTL_MS, async () => {
    const [subscription, user, grants] = await Promise.all([
    prisma.subscription.findFirst({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    // Fetched in parallel with the other two instead of after them: a cold isolate previously
    // paid an extra database round trip here on every first request for a user. UNLIMITED
    // accounts simply ignore the result below.
    prisma.userCertificationAccess.findMany({
      where: { userId },
      select: { certificationId: true, bookId: true },
    }),
  ]);
  // Staff/admin accounts always resolve to UNLIMITED — they operate the platform and
  // must see the full catalogue regardless of any personal subscription state.
  const plan = (user?.role === "ADMIN" ? "UNLIMITED" : subscription?.plan ?? "FREE") as PlanType;
  const planConfig = PLANS[plan];
  const effectiveGrants = plan === "UNLIMITED" ? [] : grants;

  const info: EntitlementInfo = {
    plan,
    certAccessType: planConfig.certAccess.type,
    maxCertifications: planConfig.certAccess.maxCertifications,
    languages: planConfig.languages,
    tts: planConfig.tts,
    offlineAccess: planConfig.offlineAccess,
    questionPoolCap: planConfig.questionPoolCap,
    customQuizBuilder: planConfig.customQuizBuilder,
    problemReview: planConfig.problemReview,
    mockExamAccessCount: planConfig.mockExamAccessCount,
    mockExamRetakes: planConfig.mockExamRetakes,
    adaptiveDifficulty: planConfig.adaptiveDifficulty,
    topicBreakdown: planConfig.topicBreakdown,
    passProbability: planConfig.passProbability,
    ticketPriority: planConfig.ticketPriority,
    dedicatedAgent: planConfig.dedicatedAgent,
    aiMessagesPerMonth: planConfig.limits.aiMessages === -1 ? null : planConfig.limits.aiMessages,
    aiMessagesWindow: planConfig.aiMessagesWindow,
    topicPreviewLimit: planConfig.topicPreviewLimit,
    grants: effectiveGrants,
  };

    return info;
  });
}

/** Start of the usage window a plan's AI-message cap resets on — today at midnight for a
 *  daily cap (Free), the 1st of the month at midnight for a monthly cap (Starter). */
export function getUsageWindowStart(window: "day" | "month"): Date {
  const d = new Date();
  if (window === "month") d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Count of user-authored chat messages since `since`, across all of the user's chat
 * sessions — used to enforce `aiMessagesPerMonth` against whichever window the plan resets on
 * (see `aiMessagesWindow` / `getUsageWindowStart`). Messages are stored as a JSON array per
 * session (see `ChatSession.messages`), not as separate rows. */
export async function getAiMessageCount(userId: string, since: Date): Promise<number> {
  const sessions = await prisma.chatSession.findMany({
    where: { userId, updatedAt: { gte: since } },
    select: { messages: true },
  });

  let count = 0;
  for (const session of sessions) {
    const messages = Array.isArray(session.messages)
      ? (session.messages as unknown as { role: string; timestamp: string }[])
      : [];
    for (const m of messages) {
      if (m.role === "user" && new Date(m.timestamp) >= since) count++;
    }
  }
  return count;
}

export async function canAccessCertification(userId: string, certificationId: string): Promise<boolean> {
  const ent = await getUserEntitlement(userId);
  if (ent.plan === "UNLIMITED") return true;
  return ent.grants.some((g) => g.certificationId === certificationId);
}

export async function canAccessBook(userId: string, bookId: string): Promise<boolean> {
  const ent = await getUserEntitlement(userId);
  if (ent.plan === "UNLIMITED") return true;

  const book = await prisma.book.findUnique({ where: { id: bookId }, select: { certificationId: true } });
  if (!book) return false;

  return ent.grants.some(
    (g) => g.certificationId === book.certificationId && (g.bookId === null || g.bookId === bookId)
  );
}

const ORDERED_TOPICS_TTL_MS = 60_000;

/** Published topic IDs of a book, in reading order (chapter order, then topic order within
 *  each chapter) — the single source of truth for "what order do this book's topics appear
 *  in," used both to rank an individual topic and to cap a book's topic list to the first N
 *  for plans with a `topicPreviewLimit` (e.g. Free). Cached via the shared two-layer cache:
 *  the list only changes when an admin reorders or publishes content. */
async function getOrderedTopicIdsForBook(bookId: string): Promise<string[]> {
  return withServerCache(`ordered-topics:${bookId}`, ORDERED_TOPICS_TTL_MS, async () => {
    const chapters = await prisma.chapter.findMany({
      where: { bookId },
      orderBy: { order: "asc" },
      select: {
        topics: { where: { isPublished: true }, orderBy: { order: "asc" }, select: { id: true } },
      },
    });
    return chapters.flatMap((c) => c.topics.map((t) => t.id));
  });
}

/** 1-based rank of a topic within its book's cross-chapter reading order, or `null` if the
 *  topic doesn't exist or isn't published. Used to enforce `topicPreviewLimit`. */
export async function getTopicRankInBook(topicId: string): Promise<number | null> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { isPublished: true, chapter: { select: { bookId: true } } },
  });
  if (!topic || !topic.isPublished) return null;

  const orderedIds = await getOrderedTopicIdsForBook(topic.chapter.bookId);
  const idx = orderedIds.indexOf(topicId);
  return idx === -1 ? null : idx + 1;
}

export type TopicAccessReason = "ok" | "not_found" | "not_entitled" | "preview_limit";

export interface TopicAccessDetail {
  allowed: boolean;
  reason: TopicAccessReason;
  plan: PlanType;
  topicPreviewLimit: number | null;
}

/** Like `canAccessTopic`, but says *why* access was denied, so the UI can show a plan-specific
 *  message (free-preview limit reached vs. certification not selected) instead of a bare
 *  boolean that collapses every denial into "Topic not found". */
export async function getTopicAccessDetail(
  userId: string,
  topicId: string
): Promise<TopicAccessDetail> {
  // Resolve the entitlement first (cached per isolate) so an UNLIMITED user never pays for the
  // book/rank lookups at all.
  const ent = await getUserEntitlement(userId);
  const base = { plan: ent.plan, topicPreviewLimit: ent.topicPreviewLimit };
  if (ent.plan === "UNLIMITED") return { ...base, allowed: true, reason: "ok" };

  // One query now returns the topic's book *and* that book's certification, replacing the
  // previous topic lookup + book lookup pair (plus a second topic lookup inside the rank helper).
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: {
      isPublished: true,
      chapter: { select: { bookId: true, book: { select: { certificationId: true } } } },
    },
  });
  if (!topic || !topic.isPublished) return { ...base, allowed: false, reason: "not_found" };

  const { bookId, book } = topic.chapter;
  const granted = ent.grants.some(
    (g) => g.certificationId === book.certificationId && (g.bookId === null || g.bookId === bookId)
  );
  if (!granted) return { ...base, allowed: false, reason: "not_entitled" };
  if (ent.topicPreviewLimit === null) return { ...base, allowed: true, reason: "ok" };

  const orderedIds = await getOrderedTopicIdsForBook(bookId);
  const idx = orderedIds.indexOf(topicId);
  const withinPreview = idx !== -1 && idx + 1 <= ent.topicPreviewLimit;
  return { ...base, allowed: withinPreview, reason: withinPreview ? "ok" : "preview_limit" };
}

export async function canAccessTopic(userId: string, topicId: string): Promise<boolean> {
  return (await getTopicAccessDetail(userId, topicId)).allowed;
}

/** How many distinct mock exams (template-based + free-generated) a plan's `mockExamAccessCount`
 *  has already been spent on. Only `isCompleted` exams consume a slot — an abandoned/unfinished
 *  attempt shouldn't permanently cost the user one of their limited mock exams. A free-generated
 *  mock (no templateId) always counts as its own slot; a template-based mock counts once per
 *  distinct templateId regardless of how many retakes were taken against it. */
export async function countDistinctMockExamsUsed(userId: string): Promise<number> {
  const completedMocks = await prisma.exam.findMany({
    where: { userId, examType: "MOCK", isCompleted: true },
    select: { templateId: true },
  });
  const distinctTemplateIds = new Set(completedMocks.filter((e) => e.templateId).map((e) => e.templateId));
  const freeGeneratedCount = completedMocks.filter((e) => !e.templateId).length;
  return distinctTemplateIds.size + freeGeneratedCount;
}

/** Gate for starting a mock exam the user has never completed before — a fresh free-form
 *  generation, or a template they haven't finished a prior attempt of. `mockExamAccessCount:
 *  null` means unlimited (Pro and above). */
export async function canStartNewMockExam(userId: string): Promise<{ allowed: boolean; reason?: string }> {
  const entitlement = await getUserEntitlement(userId);
  if (entitlement.mockExamAccessCount === null) return { allowed: true };

  const used = await countDistinctMockExamsUsed(userId);
  if (used >= entitlement.mockExamAccessCount) {
    return {
      allowed: false,
      reason: `Your ${PLANS[entitlement.plan].name} plan includes ${entitlement.mockExamAccessCount} mock exam${
        entitlement.mockExamAccessCount === 1 ? "" : "s"
      }. Upgrade for more.`,
    };
  }
  return { allowed: true };
}

/** Gate for retaking a specific mock template the user has completed at least once already.
 *  `mockExamRetakes: null` means unlimited retakes. */
export async function canRetakeMockTemplate(userId: string, templateId: string): Promise<{ allowed: boolean; reason?: string }> {
  const entitlement = await getUserEntitlement(userId);
  if (entitlement.mockExamRetakes === null) return { allowed: true };

  const priorCompleted = await prisma.exam.count({
    where: { userId, templateId, examType: "MOCK", isCompleted: true },
  });
  const maxAttempts = entitlement.mockExamRetakes + 1;
  if (priorCompleted >= maxAttempts) {
    return {
      allowed: false,
      reason: `You've used all ${maxAttempts} of your attempts for this exam on the ${PLANS[entitlement.plan].name} plan. Upgrade for unlimited retakes.`,
    };
  }
  return { allowed: true };
}

export async function getEntitledCertificationIds(userId: string): Promise<string[] | "ALL"> {
  const ent = await getUserEntitlement(userId);
  if (ent.plan === "UNLIMITED") return "ALL";
  return ent.grants.map((g) => g.certificationId);
}

/** Every published topic ID within the user's entitled scope — the single source of truth
 *  for "which topics can this user access," used everywhere on the Progress page. Books
 *  granted under a `topicPreviewLimit` plan (Free) are capped to their first N topics in
 *  reading order rather than returning every topic in the book. */
export async function getAccessibleTopicIds(userId: string): Promise<string[]> {
  return withServerCache(`accessible-topics:${userId}`, ACCESSIBLE_TOPICS_TTL_MS, () =>
    computeAccessibleTopicIds(userId)
  );
}

/** One published topic with just the fields needed to decide access from already-fetched data. */
export interface TopicScopeRow {
  id: string;
  order: number;
  chapter: { certificationId: string; bookId: string; order: number };
}

/** Pure version of `computeAccessibleTopicIds` below, for callers that already fetched the
 *  published-topic list in the same batch as everything else (the dashboard loader). Folding the
 *  entitlement into this removes one sequential database stage from the critical path: instead of
 *  entitlement round-trip → accessible-topics round-trip, the topics arrive alongside the
 *  entitlement queries and access is decided in memory. The topic list is small (hundreds of
 *  rows), so this stays cheap. */
export function computeAccessibleTopicIdsFromScopes(
  entitlement: EntitlementInfo,
  topics: TopicScopeRow[]
): string[] {
  if (entitlement.plan === "UNLIMITED") return topics.map((t) => t.id);
  if (entitlement.grants.length === 0) return [];

  const fullCertIds = new Set(
    entitlement.grants.filter((g) => g.bookId === null).map((g) => g.certificationId)
  );
  const grantedBookIds = new Set(
    entitlement.grants.filter((g) => g.bookId !== null).map((g) => g.bookId!)
  );

  // Rank within each granted book, in reading order (chapter order, then topic order), so a
  // preview-limited plan caps to its first N topics exactly like the query-based version.
  const rankByTopicId = new Map<string, number>();
  if (entitlement.topicPreviewLimit !== null) {
    const byBook = new Map<string, TopicScopeRow[]>();
    for (const t of topics) {
      if (!grantedBookIds.has(t.chapter.bookId)) continue;
      const list = byBook.get(t.chapter.bookId) ?? [];
      list.push(t);
      byBook.set(t.chapter.bookId, list);
    }
    for (const list of byBook.values()) {
      list.sort((a, b) => a.chapter.order - b.chapter.order || a.order - b.order);
      list.forEach((t, i) => rankByTopicId.set(t.id, i + 1));
    }
  }

  return topics
    .filter((t) => {
      if (fullCertIds.has(t.chapter.certificationId)) return true;
      if (!grantedBookIds.has(t.chapter.bookId)) return false;
      if (entitlement.topicPreviewLimit === null) return true;
      const rank = rankByTopicId.get(t.id);
      return rank !== undefined && rank <= entitlement.topicPreviewLimit;
    })
    .map((t) => t.id);
}

async function computeAccessibleTopicIds(userId: string): Promise<string[]> {
  const entitlement = await getUserEntitlement(userId);

  if (entitlement.plan === "UNLIMITED") {
    const topics = await prisma.topic.findMany({ where: { isPublished: true }, select: { id: true } });
    return topics.map((t) => t.id);
  }
  if (entitlement.grants.length === 0) return [];

  const fullCertIds = entitlement.grants.filter((g) => g.bookId === null).map((g) => g.certificationId);
  const bookIds = entitlement.grants.filter((g) => g.bookId !== null).map((g) => g.bookId!);

  const topicIds: string[] = [];

  const or: object[] = [];
  if (fullCertIds.length > 0) or.push({ chapter: { certificationId: { in: fullCertIds } } });
  if (bookIds.length > 0 && entitlement.topicPreviewLimit === null) {
    or.push({ chapter: { bookId: { in: bookIds } } });
  }
  if (or.length > 0) {
    const topics = await prisma.topic.findMany({ where: { isPublished: true, OR: or }, select: { id: true } });
    topicIds.push(...topics.map((t) => t.id));
  }

  if (bookIds.length > 0 && entitlement.topicPreviewLimit !== null) {
    const orderedLists = await Promise.all(
      bookIds.map((bookId) => getOrderedTopicIdsForBook(bookId))
    );
    for (const ordered of orderedLists) {
      topicIds.push(...ordered.slice(0, entitlement.topicPreviewLimit));
    }
  }

  return topicIds;
}

export async function setEntitlements(
  userId: string,
  selections: { certificationId: string; bookId?: string }[]
): Promise<void> {
  const ent = await getUserEntitlement(userId);

  if (ent.plan === "UNLIMITED") {
    throw new Error("The Unlimited plan already includes every certification — no selection needed.");
  }

  const maxCerts = ent.maxCertifications ?? Infinity;
  if (selections.length === 0) {
    throw new Error("Select at least one certification.");
  }
  if (selections.length > maxCerts) {
    throw new Error(`Your plan allows up to ${maxCerts} certification${maxCerts === 1 ? "" : "s"}.`);
  }

  const uniqueCerts = new Set(selections.map((s) => s.certificationId));
  if (uniqueCerts.size !== selections.length) {
    throw new Error("Each certification can only be selected once.");
  }

  if (ent.certAccessType === "SECTION") {
    if (selections.length !== 1 || !selections[0].bookId) {
      throw new Error(`The ${PLANS[ent.plan].name} plan requires selecting exactly one section (book).`);
    }
    const book = await prisma.book.findUnique({ where: { id: selections[0].bookId } });
    if (!book || book.certificationId !== selections[0].certificationId) {
      throw new Error("That section doesn't belong to the selected certification.");
    }
  } else {
    if (selections.some((s) => s.bookId)) {
      throw new Error("This plan grants full certification access, not a single section.");
    }
    const certs = await prisma.certification.findMany({
      where: { id: { in: selections.map((s) => s.certificationId) } },
      select: { id: true },
    });
    if (certs.length !== selections.length) {
      throw new Error("One or more selected certifications don't exist.");
    }
  }

  await prisma.$transaction([
    prisma.userCertificationAccess.deleteMany({ where: { userId } }),
    prisma.userCertificationAccess.createMany({
      data: selections.map((s) => ({
        userId,
        certificationId: s.certificationId,
        bookId: s.bookId ?? null,
      })),
    }),
  ]);
  invalidateEntitlementCache(userId);
}

export async function clearEntitlements(userId: string): Promise<void> {
  await prisma.userCertificationAccess.deleteMany({ where: { userId } });
  invalidateEntitlementCache(userId);
}
