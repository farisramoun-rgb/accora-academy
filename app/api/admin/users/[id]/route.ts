import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";

const VALID_ROLES = ["ADMIN", "EDITOR", "USER", "SUPPORT"];
const VALID_STATUSES = ["ACTIVE", "SUSPENDED", "BANNED"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { role, status } = (await request.json()) as { role?: string; status?: string };

  if (id === session.user.id && (role !== undefined || status !== undefined)) {
    return NextResponse.json({ error: "You cannot change your own role or account status" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const data: { role?: "ADMIN" | "EDITOR" | "USER" | "SUPPORT"; status?: string } = {};
  if (role !== undefined) {
    if (!VALID_ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    data.role = role as "ADMIN" | "EDITOR" | "USER" | "SUPPORT";
  }
  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = status;
  }

  const updated = await prisma.user.update({ where: { id }, data });

  if (role !== undefined && role !== target.role) {
    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "ROLE_CHANGE",
      targetUserId: id,
      targetLabel: target.email ?? target.name ?? id,
      metadata: { from: target.role, to: role },
    });
  }
  if (status !== undefined && status !== target.status) {
    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: status === "ACTIVE" ? "REACTIVATE" : status,
      targetUserId: id,
      targetLabel: target.email ?? target.name ?? id,
      metadata: { from: target.status, to: status },
    });
  }

  return NextResponse.json({ data: updated });
}
