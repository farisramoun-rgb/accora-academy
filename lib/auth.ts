import NextAuth, { type AuthOptions, type Session } from "next-auth";
import { type JWT } from "next-auth/jwt";
import { getServerSession } from "next-auth/next";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
import { sendWelcomeEmail } from "./resend";
import { captureServerEvent } from "./posthog-server";
import { logger } from "./logger";
import { updateStreak, verifyCredentials } from "@/services/auth.service";
import { verifyTwoFactorCode } from "@/services/two-factor.service";
import { recordLoginEvent, isLoginEventRevoked } from "@/services/login-event.service";

export const authOptions: AuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  events: {
    // OAuth (Google) new users are created by the adapter, bypassing the credentials
    // register flow in services/auth.service createUser (which already sends the
    // welcome email) — send it here exactly once for first-time sign-ins.
    async signIn({ user, account, isNewUser }) {
      if (isNewUser && user.email) {
        try {
          await sendWelcomeEmail(user.email, user.name ?? "there");
        } catch (error) {
          logger.warn("Failed to send welcome email (OAuth sign-up)", { error: String(error) });
        }
        // Server-side sign-up event on the same distinct ID the browser identify()
        // uses (the DB user id — looked up by email, as first-time OAuth users may
        // not carry the DB id in this callback yet).
        const dbUser = await prisma.user
          .findUnique({ where: { email: user.email }, select: { id: true } })
          .catch(() => null);
        await captureServerEvent(dbUser?.id, "user signed up", {
          login_type: account?.provider ?? "oauth",
        });
      }
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        code: { label: "Two-factor code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const user = await verifyCredentials(credentials.email as string, credentials.password as string);
        if (!user) {
          return null;
        }

        // Real enforcement lives here, not in /api/auth/precheck (that route is a UX-only
        // lookup so the login form knows to show a code field — it can't be trusted on its own).
        if (user.twoFactorEnabled) {
          const code = credentials.code as string | undefined;
          if (!code || !(await verifyTwoFactorCode(user.id, code))) {
            return null;
          }
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // Credentials users already have a DB row here. First-time OAuth users do NOT yet
      // (the adapter creates them after this callback, and user.id is the provider's
      // subject id, not a DB id) — so look the DB row up by id, then by email, and only
      // enforce status when a row exists. Streak/login-event recording happens in the
      // jwt callback below, where the DB user is guaranteed to exist.
      void account;
      let dbUser = user.id
        ? await prisma.user.findUnique({ where: { id: user.id }, select: { status: true } })
        : null;
      if (!dbUser && user.email) {
        dbUser = await prisma.user.findUnique({ where: { email: user.email }, select: { status: true } });
      }
      if (dbUser && dbUser.status !== "ACTIVE") {
        return false;
      }
      return true;
    },
    async jwt({ token, user, account, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "USER";
        token.sid = user.sid;
      }
      // Record the sign-in (streak + LoginEvent) exactly once, on the initial sign-in.
      // By the time the jwt callback runs, the adapter has created/linked the DB user —
      // unlike the signIn callback above, where first-time OAuth users have no row yet
      // (recording there violated LoginEvent's FK to User).
      if (user && trigger === "signIn" && user.id) {
        try {
          const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { id: true } });
          if (dbUser) {
            await updateStreak(user.id);
            const sid = randomUUID();
            let userAgent: string | null = null;
            let ipAddress: string | null = null;
            try {
              const headerList = await headers();
              userAgent = headerList.get("user-agent");
              ipAddress = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? headerList.get("x-real-ip");
            } catch {
              // No request headers available — record without device details.
            }
            await recordLoginEvent({
              id: sid,
              userId: user.id,
              provider: account?.provider ?? "credentials",
              userAgent,
              ipAddress,
            });
            token.sid = sid;
          }
        } catch (error) {
          // Telemetry must never break sign-in.
          console.error("Failed to record login event:", error);
        }
      }
      // Lets the client force a token refresh (via useSession().update({ name })) right after
      // a profile save, so the new name shows up immediately instead of only after re-login.
      if (trigger === "update" && session?.name) {
        token.name = session.name;
      }
      return token;
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        session.user.role = token.role!;
      }
      session.impersonatedBy = token.impersonatorId
        ? { id: token.impersonatorId as string, name: (token.impersonatorName as string) ?? "Admin" }
        : null;
      session.impersonationReadOnly = token.impersonationReadOnly === true;

      session.sid = token.sid;
      // Lets a "revoke this session" action (from the login-history UI) actually force a
      // logout: the client's session hook watches for this flag and calls signOut() once it
      // sees it, since a JWT session can't otherwise be invalidated server-side mid-flight.
      if (token.sid && (await isLoginEventRevoked(token.sid))) {
        session.error = "SessionRevoked";
      }

      return session;
    },
  },
};

export const handler = NextAuth(authOptions);

export async function auth() {
  return getServerSession(authOptions);
}

export async function requireAdminSession() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function requireContentEditorSession() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "EDITOR")) {
    return null;
  }
  return session;
}

export async function requireSupportSession() {
  const session = await auth();
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPPORT")) {
    return null;
  }
  return session;
}
