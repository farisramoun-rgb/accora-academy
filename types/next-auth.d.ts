import { DefaultSession } from "next-auth";
import { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
    };
    impersonatedBy?: { id: string; name: string } | null;
    impersonationReadOnly?: boolean;
    // Opaque id of the LoginEvent row backing this session — lets the client mark "this device"
    // in the login-history UI, and lets the session callback signal a forced logout.
    sid?: string;
    error?: "SessionRevoked";
  }

  interface User {
    role?: Role;
    // Set by the signIn callback and read back in the jwt callback on the same initial
    // sign-in request — not a real User model field, just a carrier between the two callbacks.
    sid?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    impersonatorId?: string;
    impersonatorName?: string;
    impersonationReadOnly?: boolean;
    sid?: string;
  }
}
