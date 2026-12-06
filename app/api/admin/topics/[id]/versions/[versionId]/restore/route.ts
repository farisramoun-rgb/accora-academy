import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, versionId } = await params;
  const version = await prisma.topicVersion.findFirst({ where: { id: versionId, topicId: id } });
  if (!version) {
    return NextResponse.json({ error: "Version not found" }, { status: 404 });
  }

  const current = await prisma.topic.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  await prisma.topicVersion.create({
    data: {
      topicId: id,
      title: current.title,
      content: current.content,
      richContent: current.richContent ?? undefined,
      createdBy: session.user.name ?? session.user.email ?? undefined,
    },
  });

  const restored = await prisma.topic.update({
    where: { id },
    data: {
      title: version.title,
      content: version.content,
      richContent: (version.richContent ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  return NextResponse.json({ data: restored });
}
