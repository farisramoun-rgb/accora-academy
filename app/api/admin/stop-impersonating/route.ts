import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/audit-log";
import { mintRestoredSessionToken, SESSION_COOKIE_NAME } from "@/lib/impersonation";

export async function POST() {
  const session = await auth();
  if (!session?.user || !session.impersonatedBy) {
    return NextResponse.json({ error: "Not currently impersonating" }, { status: 400 });
  }

  const adminId = session.impersonatedBy.id;

  try {
    const { token, maxAge, user } = await mintRestoredSessionToken(adminId);

    await logAudit({
      actorId: adminId,
      actorName: session.impersonatedBy.name,
      action: "IMPERSONATE_END",
      targetUserId: session.user.id,
      targetLabel: session.user.email ?? session.user.name ?? session.user.id,
    });

    const redirectTo = user.role === "SUPPORT" ? "/support/users" : "/admin/users";
    const res = NextResponse.json({ success: true, redirectTo });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge,
      secure: SESSION_COOKIE_NAME.startsWith("__Secure-"),
    });
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not stop impersonation";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
