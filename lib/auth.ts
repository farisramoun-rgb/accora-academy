import NextAuth, { type AuthOptions, type Session } from "next-auth";
import { type JWT } from "next-auth/jwt";
import { getServerSession } from "next-auth/next";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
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
      if (!user.id) return true;
      const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { status: true } });
      if (dbUser && dbUser.status !== "ACTIVE") {
        return false;
      }
      // Single trigger point for both providers — credentials and Google both land here on a
      // real sign-in (not on every subsequent request, since sessions are JWT-based).
      await updateStreak(user.id);

      // Records this sign-in as a LoginEvent and carries its id forward into the JWT (via the
      // jwt callback below) so login history / active-sessions / revocation can all key off it.
      const sid = randomUUID();
      let userAgent: string | null = null;
      let ipAddress: string | null = null;
      try {
        const headerList = await headers();
        userAgent = headerList.get("user-agent");
        ipAddress = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? headerList.get("x-real-ip");
      } catch {
        // headers() is only available within a request context; if it's ever unavailable,
        // fall back to recording the event without device details rather than failing sign-in.
      }
      await recordLoginEvent({ id: sid, userId: user.id, provider: account?.provider ?? "credentials", userAgent, ipAddress });
      user.sid = sid;

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "USER";
        token.sid = user.sid;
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
