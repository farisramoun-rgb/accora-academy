import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import bcrypt from "bcryptjs";
import crypto from "crypto";

function generateTempPassword() {
  return crypto.randomBytes(9).toString("base64url");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const tempPassword = generateTempPassword();
  const hashed = await bcrypt.hash(tempPassword, 10);

  await prisma.user.update({ where: { id }, data: { password: hashed } });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "PASSWORD_RESET",
    targetUserId: id,
    targetLabel: target.email ?? target.name ?? id,
  });

  return NextResponse.json({ tempPassword });
}
