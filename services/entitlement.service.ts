import { prisma } from "@/lib/prisma";
import { PLANS, type PlanType } from "@/lib/stripe";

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

export async function getUserEntitlement(userId: string): Promise<EntitlementInfo> {
  const [subscription, user] = await Promise.all([
    prisma.subscription.findFirst({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
  ]);
  // Staff/admin accounts always resolve to UNLIMITED — they operate the platform and
  // must see the full catalogue regardless of any personal subscription state.
  const plan = (user?.role === "ADMIN" ? "UNLIMITED" : subscription?.plan ?? "STARTER") as PlanType;
  const planConfig = PLANS[plan];

  const grants =
    plan === "UNLIMITED"
      ? []
      : await prisma.userCertificationAccess.findMany({
          where: { userId },
          select: { certificationId: true, bookId: true },
        });

  return {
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
    grants,
  };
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

/** Published topic IDs of a book, in reading order (chapter order, then topic order within
 *  each chapter) — the single source of truth for "what order do this book's topics appear
 *  in," used both to rank an individual topic and to cap a book's topic list to the first N
 *  for plans with a `topicPreviewLimit` (e.g. Free). */
async function getOrderedTopicIdsForBook(bookId: string): Promise<string[]> {
  const chapters = await prisma.chapter.findMany({
    where: { bookId },
    orderBy: { order: "asc" },
    select: {
      topics: { where: { isPublished: true }, orderBy: { order: "asc" }, select: { id: true } },
    },
  });
  return chapters.flatMap((c) => c.topics.map((t) => t.id));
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

export async function canAccessTopic(userId: string, topicId: string): Promise<boolean> {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { chapter: { select: { bookId: true } } },
  });
  if (!topic) return false;
  if (!(await canAccessBook(userId, topic.chapter.bookId))) return false;

  const ent = await getUserEntitlement(userId);
  if (ent.topicPreviewLimit === null) return true;

  const rank = await getTopicRankInBook(topicId);
  return rank !== null && rank <= ent.topicPreviewLimit;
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
    for (const bookId of bookIds) {
      const ordered = await getOrderedTopicIdsForBook(bookId);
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
}

export async function clearEntitlements(userId: string): Promise<void> {
  await prisma.userCertificationAccess.deleteMany({ where: { userId } });
}
