import { prisma } from "@/lib/prisma";
import {
  getUserEntitlement,
  getAiMessageCount,
  getUsageWindowStart,
  countDistinctMockExamsUsed,
} from "@/services/entitlement.service";
import { getActivityMetrics } from "@/services/activity.service";
import { PLANS } from "@/lib/stripe";

/** Students only — searchable by name/email, capped like the equivalent admin listing. */
export async function searchStudents(search?: string) {
  return prisma.user.findMany({
    where: {
      role: "USER",
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      image: true,
      createdAt: true,
      lastActiveAt: true,
      subscriptions: { select: { plan: true, status: true }, orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

/**
 * Per-user support diagnostic panel: everything a CS agent needs to answer "why can't I do X"
 * without a screenshot — the computed entitlement (not just the raw plan), current usage against
 * each cap, and recent activity. Offline access is reported as the plan-level boolean it actually
 * is (`entitlement.offlineAccess`) — there is no per-user record anywhere in this app of what a
 * student has actually cached offline, so this deliberately does not fabricate cache statistics.
 */
export async function getUserDiagnostics(userId: string) {
  const [entitlement, subscription, activity, mockExamsUsed, failedPayments, recentPayments] = await Promise.all([
    getUserEntitlement(userId),
    prisma.subscription.findFirst({ where: { userId } }),
    getActivityMetrics(userId),
    countDistinctMockExamsUsed(userId),
    prisma.payment.findMany({
      where: { userId, status: "FAILED" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const aiSince = getUsageWindowStart(entitlement.aiMessagesWindow);
  const aiMessagesUsed = await getAiMessageCount(userId, aiSince);

  return {
    plan: {
      key: entitlement.plan,
      name: PLANS[entitlement.plan].name,
    },
    subscription: subscription
      ? {
          status: subscription.status,
          cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          currentPeriodEnd: subscription.currentPeriodEnd,
          hasStripeSubscription: !!subscription.stripeSubscriptionId,
        }
      : null,
    entitlement,
    usage: {
      aiMessages: { used: aiMessagesUsed, limit: entitlement.aiMessagesPerMonth, window: entitlement.aiMessagesWindow },
      mockExams: { used: mockExamsUsed, limit: entitlement.mockExamAccessCount },
      offlineAccessGranted: entitlement.offlineAccess,
    },
    failedPayments: failedPayments.map((p) => ({
      id: p.id,
      amount: p.amount,
      currency: p.currency,
      description: p.description,
      createdAt: p.createdAt,
    })),
    recentPayments: recentPayments.map((p) => ({
      id: p.id,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      description: p.description,
      refundedAt: p.refundedAt,
      createdAt: p.createdAt,
    })),
    activity: {
      avgDailyMinutesThisWeek: activity.avgDailyMinutesThisWeek,
      totalSessions: activity.totalSessions,
      mostProductiveDay: activity.mostProductiveDay,
    },
  };
}
