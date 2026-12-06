import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const TEMPLATE_LESSON_TYPE: Record<string, "TEXT" | "VIDEO" | "INTERACTIVE"> = {
  STANDARD: "TEXT",
  VIDEO: "VIDEO",
  QUIZ: "INTERACTIVE",
};

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET() {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const certifications = await prisma.certification.findMany({
    orderBy: { name: "asc" },
    include: {
      books: {
        orderBy: { order: "asc" },
        include: {
          chapters: {
            orderBy: { order: "asc" },
            include: {
              topics: {
                orderBy: { order: "asc" },
                include: { lessons: { select: { id: true, type: true } } },
              },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ data: certifications });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { chapterId, title, content, template, isPublished } = body as {
    chapterId: string;
    title: string;
    content?: string;
    template: keyof typeof TEMPLATE_LESSON_TYPE;
    isPublished?: boolean;
  };

  if (!chapterId || !title || !template) {
    return NextResponse.json(
      { error: "chapterId, title, and template are required" },
      { status: 400 }
    );
  }

  const lessonType = TEMPLATE_LESSON_TYPE[template];
  if (!lessonType) {
    return NextResponse.json({ error: "Invalid template" }, { status: 400 });
  }

  const maxOrder = await prisma.topic.aggregate({
    where: { chapterId },
    _max: { order: true },
  });

  const topic = await prisma.topic.create({
    data: {
      chapterId,
      title,
      slug: slugify(title),
      content: content || null,
      order: (maxOrder._max.order ?? 0) + 1,
      isPublished: isPublished ?? false,
      lessons: {
        create: {
          title,
          content: content || `${title} content coming soon.`,
          type: lessonType,
          order: 1,
        },
      },
    },
    include: { lessons: true },
  });

  return NextResponse.json({ data: topic }, { status: 201 });
}
