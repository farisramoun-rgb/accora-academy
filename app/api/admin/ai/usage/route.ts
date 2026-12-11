import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dayKey, getAiSettings, getUsageSummary } from "@/lib/ai/usage-limits";

/** Admin observability: daily aggregates, heaviest students today, recent provider failures.
 *  Deliberately excludes conversation content. */
export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const requestedDays = Number(new URL(request.url).searchParams.get("days") ?? "7");
  const days = Number.isFinite(requestedDays) ? Math.min(30, Math.max(1, Math.round(requestedDays))) : 7;
  const today = dayKey();
  const sinceDate = new Date();
  sinceDate.setUTCDate(sinceDate.getUTCDate() - (days - 1));
  const cutoffDay = dayKey(sinceDate);

  const [settings, daily, todayTotals, topUsers, errors, activeUsers] = await Promise.all([
    getAiSettings(),
    prisma.aiUsage.groupBy({
      by: ["day"],
      where: { day: { gte: cutoffDay } },
      _count: { _all: true },
      _sum: { totalTokens: true, inputTokens: true, outputTokens: true },
      orderBy: { day: "desc" },
    }),
    prisma.aiUsage.aggregate({
      where: { day: today },
      _count: { _all: true },
      _sum: { totalTokens: true },
    }),
    prisma.aiUsage.groupBy({
      by: ["userId"],
      where: { day: today },
      _count: { _all: true },
      _sum: { totalTokens: true },
      orderBy: { _count: { userId: "desc" } },
      take: 10,
    }),
    prisma.aiUsage.findMany({
      where: { status: "ERROR" },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        model: true,
        errorCode: true,
        errorMessage: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.aiUsage.findMany({
      where: { day: today },
      distinct: ["userId"],
      select: { userId: true },
    }),
  ]);

  const userIds = topUsers.map((entry) => entry.userId);
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const userById = new Map(users.map((user) => [user.id, user]));

  const [usage, errorCount] = await Promise.all([
    getUsageSummary(session.user.id, settings),
    prisma.aiUsage.count({ where: { day: today, status: "ERROR" } }),
  ]);

  return NextResponse.json(
    {
      data: {
        tutorEnabled: settings.tutorEnabled,
        model: settings.model,
        providerConfigured: Boolean(process.env.EXPERIENTIAL_LABS_API_KEY),
        today: {
          day: today,
          requests: todayTotals._count._all,
          tokens: todayTotals._sum.totalTokens ?? 0,
          errors: errorCount,
          activeStudents: activeUsers.length,
          requestLimit: settings.globalDailyRequests,
          tokenLimit: settings.globalDailyTokens,
        },
        daily: daily.map((row) => ({
          day: row.day,
          requests: row._count._all,
          tokens: row._sum.totalTokens ?? 0,
          inputTokens: row._sum.inputTokens ?? 0,
          outputTokens: row._sum.outputTokens ?? 0,
        })),
        topUsers: topUsers.map((row) => {
          const user = userById.get(row.userId);
          return {
            userId: row.userId,
            name: user?.name ?? null,
            email: user?.email ?? null,
            requests: row._count._all,
            tokens: row._sum.totalTokens ?? 0,
          };
        }),
        errors,
        effectiveForAdmin: usage,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
