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

/**
 * Per-isolate cache for the revocation check. The session callback runs on EVERY `auth()`
 * call — which is every API request and every `/api/auth/session` fetch — and previously did a
 * database round-trip each time. That single query was enough to push `/api/auth/session` over
 * the Workers free-tier 10 ms CPU budget. A 30 s staleness window is harmless: a revoked
 * session is still signed out on its next check, and the write path below updates the cache
 * immediately for the isolate that performed the revocation.
 */
const REVOKE_CACHE_TTL_MS = 30_000;
const revokeCache = new Map<string, { revoked: boolean; expiresAt: number }>();

function cacheRevocation(id: string, revoked: boolean) {
  if (revokeCache.size > 2000) revokeCache.clear();
  revokeCache.set(id, { revoked, expiresAt: Date.now() + REVOKE_CACHE_TTL_MS });
}

export async function isLoginEventRevoked(id: string): Promise<boolean> {
  const cached = revokeCache.get(id);
  if (cached && cached.expiresAt > Date.now()) return cached.revoked;

  const event = await prisma.loginEvent.findUnique({ where: { id }, select: { revokedAt: true } });
  const revoked = !!event?.revokedAt;
  cacheRevocation(id, revoked);
  return revoked;
}

export async function revokeLoginEvent(userId: string, eventId: string) {
  const event = await prisma.loginEvent.findUnique({ where: { id: eventId } });
  if (!event || event.userId !== userId) {
    throw new Error("Session not found.");
  }
  await prisma.loginEvent.update({ where: { id: eventId }, data: { revokedAt: new Date() } });
  cacheRevocation(eventId, true);
}
