import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { chapterIds } = (await request.json()) as { chapterIds: string[] };
  if (!Array.isArray(chapterIds) || chapterIds.length === 0) {
    return NextResponse.json({ error: "chapterIds must be a non-empty array" }, { status: 400 });
  }

  await prisma.$transaction(
    chapterIds.map((chapterId, index) =>
      prisma.chapter.update({ where: { id: chapterId }, data: { order: index + 1 } })
    )
  );

  return NextResponse.json({ success: true });
}
