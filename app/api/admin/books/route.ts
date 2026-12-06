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
  const certificationId = searchParams.get("certificationId");
  if (!certificationId) {
    return NextResponse.json({ error: "certificationId is required" }, { status: 400 });
  }

  const books = await prisma.book.findMany({
    where: { certificationId },
    include: {
      chapters: { select: { id: true, topics: { select: { id: true } } } },
    },
    orderBy: { order: "asc" },
  });

  return NextResponse.json({
    data: books.map((b) => ({
      ...b,
      chapterCount: b.chapters.length,
      topicCount: b.chapters.reduce((sum, c) => sum + c.topics.length, 0),
      chapters: undefined,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { certificationId, title, description, isPublished } = body as {
    certificationId: string;
    title: string;
    description?: string;
    isPublished?: boolean;
  };

  if (!certificationId || !title) {
    return NextResponse.json({ error: "certificationId and title are required" }, { status: 400 });
  }

  const certification = await prisma.certification.findUnique({ where: { id: certificationId } });
  if (!certification) {
    return NextResponse.json({ error: "Certification not found" }, { status: 404 });
  }

  let slug = slugify(title);
  const existing = await prisma.book.findFirst({ where: { certificationId, slug } });
  if (existing) slug = `${slug}-${Date.now()}`;

  const maxOrder = await prisma.book.aggregate({
    where: { certificationId },
    _max: { order: true },
  });

  const created = await prisma.book.create({
    data: {
      certificationId,
      title,
      slug,
      description: description || null,
      order: (maxOrder._max.order ?? 0) + 1,
      isPublished: !!isPublished,
    },
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
