import { NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit-log";
import { mintImpersonationToken, SESSION_COOKIE_NAME } from "@/lib/impersonation";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
  if (!reason?.trim()) {
    return NextResponse.json({ error: "A reason is required to view a student's account" }, { status: 400 });
  }

  try {
    const { token, maxAge, target } = await mintImpersonationToken(
      id,
      { id: session.user.id, name: session.user.name ?? null },
      { readOnly: true }
    );

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "IMPERSONATE_START",
      targetUserId: target.id,
      targetLabel: target.email ?? target.name ?? target.id,
      metadata: { readOnly: true, reason: reason.trim() },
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
