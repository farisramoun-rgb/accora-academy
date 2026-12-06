import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials } from "@/services/auth.service";

// UX-only: tells the login form whether to reveal a 2FA code field before it submits the real
// signIn() call. Never treated as authoritative — authorize() in lib/auth.ts re-verifies the
// password and the 2FA code itself, so this endpoint can't be used to bypass either check.
export async function POST(request: NextRequest) {
  const { email, password } = (await request.json()) as { email?: string; password?: string };
  if (!email || !password) {
    return NextResponse.json({ valid: false });
  }

  const user = await verifyCredentials(email, password);
  if (!user) {
    return NextResponse.json({ valid: false });
  }

  return NextResponse.json({ valid: true, twoFactorRequired: user.twoFactorEnabled });
}
