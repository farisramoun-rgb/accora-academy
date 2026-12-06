import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { exportUserData } from "@/services/compliance.service";
import { logAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const data = await exportUserData(id);

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "GDPR_EXPORT",
    targetUserId: id,
    targetLabel: target.email ?? target.name ?? id,
  });

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="user-data-${id}.json"`,
    },
  });
}
