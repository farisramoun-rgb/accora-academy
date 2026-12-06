import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId");
  if (!bookId) {
    return NextResponse.json({ error: "bookId is required" }, { status: 400 });
  }

  const chapters = await prisma.chapter.findMany({
    where: { bookId },
    include: {
      topics: { select: { id: true } },
      prerequisiteChapter: { select: { id: true, title: true } },
    },
    orderBy: { order: "asc" },
  });

  return NextResponse.json({
    data: chapters.map((c) => ({ ...c, topicCount: c.topics.length, topics: undefined })),
  });
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { bookId, title, description, prerequisiteChapterId, unlockThreshold, isPublished } = body as {
    bookId: string;
    title: string;
    description?: string;
    prerequisiteChapterId?: string;
    unlockThreshold?: number;
    isPublished?: boolean;
  };

  if (!bookId || !title) {
    return NextResponse.json({ error: "bookId and title are required" }, { status: 400 });
  }

  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }
  const certificationId = book.certificationId;

  let slug = slugify(title);
  const existing = await prisma.chapter.findFirst({ where: { certificationId, slug } });
  if (existing) slug = `${slug}-${Date.now()}`;

  const maxOrder = await prisma.chapter.aggregate({
    where: { bookId },
    _max: { order: true },
  });

  const created = await prisma.chapter.create({
    data: {
      certificationId,
      bookId,
      title,
      slug,
      description: description || null,
      order: (maxOrder._max.order ?? 0) + 1,
      isPublished: !!isPublished,
      prerequisiteChapterId: prerequisiteChapterId || null,
      unlockThreshold: unlockThreshold ?? null,
    },
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
