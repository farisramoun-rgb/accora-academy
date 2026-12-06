import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTopicById } from "@/services/study.service";
import type { TopicRichContent } from "@/types/topic-content";
import type { Prisma } from "@prisma/client";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const topic = await getTopicById(id);
  if (!topic) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  return NextResponse.json({ data: topic });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { title, content, isPublished, richContent, titleAr, contentAr } = body as {
    title?: string;
    content?: string;
    isPublished?: boolean;
    richContent?: Partial<TopicRichContent>;
    titleAr?: string;
    contentAr?: string;
  };

  const data: {
    title?: string;
    slug?: string;
    content?: string;
    isPublished?: boolean;
    richContent?: Prisma.InputJsonValue;
    titleAr?: string;
    contentAr?: string;
  } = {};
  if (title !== undefined) {
    data.title = title;
    data.slug = slugify(title);
  }
  if (content !== undefined) data.content = content;
  if (isPublished !== undefined) data.isPublished = isPublished;
  if (titleAr !== undefined) data.titleAr = titleAr;
  if (contentAr !== undefined) data.contentAr = contentAr;

  const existingTopic = await prisma.topic.findUnique({ where: { id } });
  if (!existingTopic) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }

  if (richContent !== undefined) {
    const merged = {
      ...(existingTopic.richContent as Record<string, unknown> | null),
      ...richContent,
    };
    data.richContent = merged as Prisma.InputJsonValue;
  }

  const contentChanged =
    title !== undefined || content !== undefined || richContent !== undefined || titleAr !== undefined || contentAr !== undefined;
  if (contentChanged) {
    await prisma.topicVersion.create({
      data: {
        topicId: id,
        title: existingTopic.title,
        content: existingTopic.content,
        richContent: existingTopic.richContent ?? undefined,
        createdBy: session.user.name ?? session.user.email ?? undefined,
      },
    });
  }

  const topic = await prisma.topic.update({ where: { id }, data });
  return NextResponse.json({ data: topic });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await prisma.topic.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete topic. It may still be referenced by other content." },
      { status: 409 }
    );
  }
}
