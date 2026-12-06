import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { topicIds } = (await request.json()) as { topicIds: string[] };
  if (!Array.isArray(topicIds) || topicIds.length === 0) {
    return NextResponse.json({ error: "topicIds must be a non-empty array" }, { status: 400 });
  }

  await prisma.$transaction(
    topicIds.map((topicId, index) =>
      prisma.topic.update({ where: { id: topicId }, data: { order: index + 1 } })
    )
  );

  return NextResponse.json({ success: true });
}
