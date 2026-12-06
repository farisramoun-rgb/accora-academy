import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit-log";
import { mintImpersonationToken, SESSION_COOKIE_NAME } from "@/lib/impersonation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const { token, maxAge, target } = await mintImpersonationToken(id, {
      id: session.user.id,
      name: session.user.name ?? null,
    });

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "IMPERSONATE_START",
      targetUserId: target.id,
      targetLabel: target.email ?? target.name ?? target.id,
    });

    const res = NextResponse.json({ success: true, redirectTo: "/home" });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge,
      secure: SESSION_COOKIE_NAME.startsWith("__Secure-"),
    });
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start impersonation";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
