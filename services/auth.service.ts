import { prisma } from "@/lib/prisma";
import { hash, compare } from "bcryptjs";
import { sendWelcomeEmail } from "@/lib/resend";
import { captureServerEvent } from "@/lib/posthog-server";
import { logger } from "@/lib/logger";

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
}) {
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existingUser) {
    throw new Error("A user with this email already exists");
  }

  const hashedPassword = await hash(data.password, 12);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: hashedPassword,
      profile: {
        create: {},
      },
      subscriptions: {
        create: {
          plan: "FREE",
          status: "ACTIVE",
        },
      },
    },
    include: {
      profile: true,
      subscriptions: true,
    },
  });

  try {
    await sendWelcomeEmail(data.email, data.name);
  } catch (error) {
    logger.warn("Failed to send welcome email", { error: String(error) });
  }

  await captureServerEvent(user.id, "user signed up", { login_type: "email" });

  return user;
}

/** Shared by both the NextAuth authorize() (the real, authoritative check) and the
 * /api/auth/precheck route (a UX-only lookup so the login form knows whether to reveal a 2FA
 * code field before submitting) — kept in one place so the two never drift. */
export async function verifyCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.password) return null;
  if (user.status !== "ACTIVE") return null;

  const isValid = await compare(password, user.password);
  if (!isValid) return null;

  return user;
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    include: {
      profile: true,
      subscriptions: true,
    },
  });
}

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: {
      profile: true,
      subscriptions: true,
      studyProgress: true,
      accounts: { select: { provider: true } },
      _count: {
        select: {
          exams: true,
          flashcards: true,
          notes: true,
        },
      },
    },
  });
}

/** Purpose-built read for the Account page. `getUserById` loads every study-progress row and the
 *  full subscription history, which is far more than the page renders; on a slow client-to-database
 *  link that is both bandwidth and sequential Prisma relation queries. These four lookups run in
 *  parallel and select only what the profile card and its security panels actually show. */
export async function getAccountOverview(userId: string) {
  const [user, profile, accounts, subscription] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        image: true,
        createdAt: true,
        password: true,
        twoFactorEnabled: true,
        _count: { select: { studyProgress: true, exams: true, flashcards: true, notes: true } },
      },
    }),
    prisma.profile.findUnique({ where: { userId }, select: { bio: true, preferredLang: true } }),
    prisma.account.findMany({ where: { userId }, select: { provider: true } }),
    prisma.subscription.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { plan: true, status: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
    }),
  ]);

  if (!user) return null;
  return { ...user, profile, accounts, subscriptions: subscription ? [subscription] : [] };
}

/** Verifies the caller's current password before rotating it — this is a security-sensitive
 * self-service action, not an admin override, so it can't skip re-authentication. Accounts that
 * signed up via Google (no password set) have nothing to verify against and are rejected. */
export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password: true } });
  if (!user?.password) {
    throw new Error("This account signs in with Google and has no password to change.");
  }

  const isValid = await compare(currentPassword, user.password);
  if (!isValid) {
    throw new Error("Current password is incorrect.");
  }

  const hashed = await hash(newPassword, 12);
  await prisma.user.update({ where: { id: userId }, data: { password: hashed } });
}

/** Self-service deactivation reuses the same SUSPENDED status the admin panel already uses —
 * it blocks login via the existing status check in lib/auth.ts, and can be reversed by an
 * admin the same way an admin-initiated suspension is (there's no self-service reactivation,
 * intentionally, since a suspended account can't authenticate to request one). */
export async function deactivateUser(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
}

export async function updateUserProfile(
  userId: string,
  data: {
    bio?: string;
    certifications?: string[];
    studyGoal?: string;
    dailyGoal?: number;
    preferredLang?: string;
  }
) {
  return prisma.profile.upsert({
    where: { userId },
    update: data,
    create: {
      userId,
      ...data,
    },
  });
}

export async function updateUserName(userId: string, name: string) {
  return prisma.user.update({ where: { id: userId }, data: { name } });
}

export async function updateUserOnboarding(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { onboarding: true },
  });
}

/** Midnight-UTC timestamp for a date — used so streak continuity is judged by calendar day
 * crossed, not by a raw 24-hour rolling window (which would wrongly credit e.g. 11pm Monday
 * then 10pm Wednesday, ~47h apart, as consecutive days). */
function utcDateOnly(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Called once per real sign-in (see the `signIn` callback in lib/auth.ts, the single place
 * that touches `lastActiveAt`/`streak`) — not on every request, so a day only ever advances
 * the streak once. */
export async function updateStreak(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  const now = new Date();
  const lastActive = user.lastActiveAt;

  if (!lastActive) {
    await prisma.user.update({
      where: { id: userId },
      data: { streak: 1, longestStreak: Math.max(1, user.longestStreak), lastActiveAt: now },
    });
    return;
  }

  const diffDays = Math.round((utcDateOnly(now) - utcDateOnly(lastActive)) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // Same calendar day as the last recorded activity — refresh the timestamp, streak unchanged.
    await prisma.user.update({ where: { id: userId }, data: { lastActiveAt: now } });
  } else if (diffDays === 1) {
    const newStreak = user.streak + 1;
    await prisma.user.update({
      where: { id: userId },
      data: { streak: newStreak, longestStreak: Math.max(newStreak, user.longestStreak), lastActiveAt: now },
    });
  } else {
    await prisma.user.update({
      where: { id: userId },
      data: { streak: 1, longestStreak: Math.max(1, user.longestStreak), lastActiveAt: now },
    });
  }
}
