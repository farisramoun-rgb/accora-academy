import { prisma } from "@/lib/prisma";

/** Called from the NextAuth signIn callback on every real sign-in. The generated id is also
 * embedded in the JWT as `sid`, so the session callback can later check whether this specific
 * row has been revoked (see lib/auth.ts). */
export async function recordLoginEvent(data: {
  id: string;
  userId: string;
  provider: string;
  userAgent: string | null;
  ipAddress: string | null;
}) {
  await prisma.loginEvent.create({ data });
}

export async function listLoginEvents(userId: string, limit = 20) {
  return prisma.loginEvent.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function isLoginEventRevoked(id: string): Promise<boolean> {
  const event = await prisma.loginEvent.findUnique({ where: { id }, select: { revokedAt: true } });
  return !!event?.revokedAt;
}

export async function revokeLoginEvent(userId: string, eventId: string) {
  const event = await prisma.loginEvent.findUnique({ where: { id: eventId } });
  if (!event || event.userId !== userId) {
    throw new Error("Session not found.");
  }
  await prisma.loginEvent.update({ where: { id: eventId }, data: { revokedAt: new Date() } });
}
