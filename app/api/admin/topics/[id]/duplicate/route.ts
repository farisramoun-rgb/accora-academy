import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const source = await prisma.topic.findUnique({ where: { id }, include: { lessons: true } });
  if (!source) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  const maxOrder = await prisma.topic.aggregate({
    where: { chapterId: source.chapterId },
    _max: { order: true },
  });

  const title = `${source.title} (Copy)`;
  let slug = slugify(title);
  const slugExists = await prisma.topic.findFirst({ where: { chapterId: source.chapterId, slug } });
  if (slugExists) slug = `${slug}-${Date.now()}`;

  const duplicate = await prisma.topic.create({
    data: {
      chapterId: source.chapterId,
      title,
      slug,
      content: source.content,
      richContent: (source.richContent ?? undefined) as Prisma.InputJsonValue | undefined,
      order: (maxOrder._max.order ?? 0) + 1,
      isPublished: false,
      lessons: {
        create: source.lessons.map((l) => ({
          title: l.title,
          content: l.content,
          type: l.type,
          order: l.order,
          duration: l.duration,
        })),
      },
    },
    include: { lessons: true },
  });

  return NextResponse.json({ data: duplicate }, { status: 201 });
}
