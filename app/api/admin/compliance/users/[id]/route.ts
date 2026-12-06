import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { deleteUserAccount } from "@/services/compliance.service";
import { logAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  if (id === session.user.id) {
    return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  if (target.role === "ADMIN") {
    return NextResponse.json({ error: "Admin accounts cannot be deleted through this tool" }, { status: 403 });
  }

  const label = target.email ?? target.name ?? id;
  await deleteUserAccount(id);

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "GDPR_DELETE",
    targetLabel: label,
    metadata: { deletedUserId: id, role: target.role },
  });

  return NextResponse.json({ success: true });
}
