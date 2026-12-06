import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const flaggedOnly = searchParams.get("flagged") === "true";

  const sessions = await prisma.chatSession.findMany({
    where: flaggedOnly ? { isFlagged: true } : undefined,
    include: {
      user: { select: { id: true, name: true, email: true } },
      topic: { select: { id: true, title: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ data: sessions });
}
