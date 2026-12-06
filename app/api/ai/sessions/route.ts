import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ChatMode } from "@/types/chat";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");

  const sessions = await prisma.chatSession.findMany({
    where: { userId: session.user.id, ...(mode ? { mode } : {}) },
    orderBy: { updatedAt: "desc" },
    take: 20,
    select: { id: true, title: true, mode: true, topicId: true, updatedAt: true },
  });

  return NextResponse.json({ data: sessions });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { mode, topicId } = (await request.json().catch(() => ({}))) as {
    mode?: ChatMode;
    topicId?: string;
  };

  const chatSession = await prisma.chatSession.create({
    data: {
      userId: session.user.id,
      mode: mode ?? "CHAT",
      topicId: topicId ?? null,
      messages: [],
    },
  });

  return NextResponse.json({ data: chatSession }, { status: 201 });
}
