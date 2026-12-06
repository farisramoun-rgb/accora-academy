import { encode } from "next-auth/jwt";
import { prisma } from "./prisma";

const IMPERSONATION_MAX_AGE = 30 * 60; // 30 minutes
const NORMAL_MAX_AGE = 30 * 24 * 60 * 60; // 30 days, matches next-auth's default

const useSecureCookies = (process.env.NEXTAUTH_URL ?? "").startsWith("https://");
export const SESSION_COOKIE_NAME = useSecureCookies
  ? "__Secure-next-auth.session-token"
  : "next-auth.session-token";

export async function mintImpersonationToken(
  targetUserId: string,
  impersonator: { id: string; name: string | null },
  options: { readOnly?: boolean } = {}
) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new Error("Target user not found");
  if (target.role !== "USER") {
    throw new Error("Only student (USER) accounts can be impersonated");
  }

  const token = await encode({
    token: {
      id: target.id,
      sub: target.id,
      role: target.role,
      name: target.name,
      email: target.email,
      picture: target.image,
      impersonatorId: impersonator.id,
      impersonatorName: impersonator.name ?? undefined,
      impersonationReadOnly: options.readOnly ?? undefined,
    },
    secret: process.env.NEXTAUTH_SECRET!,
    maxAge: IMPERSONATION_MAX_AGE,
  });

  return { token, maxAge: IMPERSONATION_MAX_AGE, target };
}

export async function mintRestoredSessionToken(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found");

  const token = await encode({
    token: {
      id: user.id,
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      picture: user.image,
    },
    secret: process.env.NEXTAUTH_SECRET!,
    maxAge: NORMAL_MAX_AGE,
  });

  return { token, maxAge: NORMAL_MAX_AGE, user };
}
