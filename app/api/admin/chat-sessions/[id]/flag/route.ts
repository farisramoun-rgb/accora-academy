import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { isFlagged, flagReason } = (await request.json()) as { isFlagged: boolean; flagReason?: string };

  const updated = await prisma.chatSession.update({
    where: { id },
    data: {
      isFlagged,
      flagReason: isFlagged ? flagReason ?? null : null,
      flaggedBy: isFlagged ? session.user.name ?? session.user.email ?? undefined : null,
      flaggedAt: isFlagged ? new Date() : null,
    },
  });

  return NextResponse.json({ data: updated });
}
