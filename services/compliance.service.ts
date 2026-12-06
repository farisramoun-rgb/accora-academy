import { prisma } from "@/lib/prisma";

// ---------- Audit Logs ----------

export async function listAuditLogs(filters: { search?: string; action?: string } = {}) {
  return prisma.auditLog.findMany({
    where: {
      action: filters.action ? filters.action : undefined,
      OR: filters.search
        ? [
            { actorName: { contains: filters.search, mode: "insensitive" } },
            { targetLabel: { contains: filters.search, mode: "insensitive" } },
            { action: { contains: filters.search, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function listAuditActions() {
  const rows = await prisma.auditLog.findMany({
    select: { action: true },
    distinct: ["action"],
  });
  return rows.map((r) => r.action).sort();
}

// ---------- Announcements ----------

export async function listAnnouncements() {
  return prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
}

export async function createAnnouncement(input: {
  title: string;
  message: string;
  sentById: string;
  sentByName?: string | null;
}) {
  const activeUsers = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    select: { id: true },
  });

  const announcement = await prisma.announcement.create({
    data: {
      title: input.title,
      message: input.message,
      sentById: input.sentById,
      sentByName: input.sentByName ?? undefined,
      recipientCount: activeUsers.length,
    },
  });

  if (activeUsers.length > 0) {
    await prisma.notification.createMany({
      data: activeUsers.map((u) => ({
        userId: u.id,
        title: input.title,
        message: input.message,
        type: "SYSTEM" as const,
      })),
    });
  }

  return announcement;
}

// ---------- GDPR: Data Export ----------

export async function exportUserData(userId: string) {
  const [
    user,
    profile,
    subscription,
    payments,
    studyProgress,
    examAttempts,
    achievements,
    bookmarks,
    notes,
    flashcards,
    chatSessions,
    notifications,
    uploads,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true, emailVerified: true },
    }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.subscription.findFirst({ where: { userId } }),
    prisma.payment.findMany({ where: { userId } }),
    prisma.studyProgress.findMany({ where: { userId } }),
    prisma.examAttempt.findMany({ where: { userId }, include: { exam: { select: { title: true, examType: true } } } }),
    prisma.achievement.findMany({ where: { userId } }),
    prisma.bookmark.findMany({ where: { userId } }),
    prisma.note.findMany({ where: { userId } }),
    prisma.flashcard.findMany({ where: { userId } }),
    prisma.chatSession.findMany({ where: { userId } }),
    prisma.notification.findMany({ where: { userId } }),
    prisma.upload.findMany({ where: { userId }, select: { id: true, name: true, type: true, size: true, status: true, createdAt: true } }),
  ]);

  if (!user) throw new Error("User not found");

  return {
    exportedAt: new Date().toISOString(),
    user,
    profile,
    subscription,
    payments,
    studyProgress,
    examAttempts,
    achievements,
    bookmarks,
    notes,
    flashcards,
    chatSessions,
    notifications,
    uploads,
  };
}

// ---------- GDPR: Account Deletion ----------

export async function deleteUserAccount(userId: string) {
  return prisma.user.delete({ where: { id: userId } });
}
