import { prisma } from "@/lib/prisma";
import {
  cacheApiPut,
  invalidateServerCache,
  setServerCache,
  withServerCache,
} from "@/lib/server-cache";

/** Called from the NextAuth signIn callback on every real sign-in. The generated id is also
 *  embedded in the JWT as `sid`, so the session callback can later check whether this specific
 *  row has been revoked (see lib/auth.ts). */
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
 * Revocation check on the session hot path. The session callback runs on EVERY `auth()` call —
 * every API request — so this goes through the shared two-layer cache (lib/server-cache.ts):
 * a cold isolate now costs one colo-cache lookup instead of a Neon round-trip. A 30 s staleness
 * window is harmless: a revoked session is still signed out on its next check after expiry, and
 * the write path below refreshes the entry immediately for the isolate that revoked it.
 */
const REVOKE_CACHE_TTL_MS = 30_000;

export async function isLoginEventRevoked(id: string): Promise<boolean> {
  return withServerCache(`login-revoked:${id}`, REVOKE_CACHE_TTL_MS, async () => {
    const event = await prisma.loginEvent.findUnique({ where: { id }, select: { revokedAt: true } });
    return !!event?.revokedAt;
  });
}

export async function revokeLoginEvent(userId: string, eventId: string) {
  const event = await prisma.loginEvent.findUnique({ where: { id: eventId } });
  if (!event || event.userId !== userId) {
    throw new Error("Session not found.");
  }
  await prisma.loginEvent.update({ where: { id: eventId }, data: { revokedAt: new Date() } });
  invalidateServerCache(`login-revoked:${eventId}`);
  // Keep the local Map hot too, so the isolate that performed the revocation does not need a
  // colo round-trip on its next session check.
  setServerCache(`login-revoked:${eventId}`, true, REVOKE_CACHE_TTL_MS);
  await cacheApiPut(`login-revoked:${eventId}`, true, REVOKE_CACHE_TTL_MS);
}
