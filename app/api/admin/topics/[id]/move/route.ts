import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { direction } = (await request.json()) as { direction: "up" | "down" };

  const topic = await prisma.topic.findUnique({ where: { id } });
  if (!topic) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  const sibling = await prisma.topic.findFirst({
    where: {
      chapterId: topic.chapterId,
      order: direction === "up" ? { lt: topic.order } : { gt: topic.order },
    },
    orderBy: { order: direction === "up" ? "desc" : "asc" },
  });

  if (!sibling) {
    return NextResponse.json({ data: topic });
  }

  await prisma.$transaction([
    prisma.topic.update({ where: { id: topic.id }, data: { order: sibling.order } }),
    prisma.topic.update({ where: { id: sibling.id }, data: { order: topic.order } }),
  ]);

  return NextResponse.json({ success: true });
}
