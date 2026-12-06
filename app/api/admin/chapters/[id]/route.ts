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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { title, description, isPublished, prerequisiteChapterId, unlockThreshold, bookId } = body as {
    title?: string;
    description?: string | null;
    isPublished?: boolean;
    prerequisiteChapterId?: string | null;
    unlockThreshold?: number | null;
    bookId?: string;
  };

  if (prerequisiteChapterId === id) {
    return NextResponse.json({ error: "A module cannot be its own prerequisite" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (title !== undefined) {
    data.title = title;
    data.slug = slugify(title);
  }
  if (description !== undefined) data.description = description;
  if (isPublished !== undefined) data.isPublished = isPublished;
  if (prerequisiteChapterId !== undefined) data.prerequisiteChapterId = prerequisiteChapterId || null;
  if (unlockThreshold !== undefined) data.unlockThreshold = unlockThreshold;

  if (bookId !== undefined) {
    const chapter = await prisma.chapter.findUnique({ where: { id }, select: { certificationId: true } });
    const book = await prisma.book.findUnique({ where: { id: bookId }, select: { certificationId: true } });
    if (!book) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    if (!chapter || book.certificationId !== chapter.certificationId) {
      return NextResponse.json({ error: "Cannot move a module to a book in a different certification" }, { status: 400 });
    }
    data.bookId = bookId;
  }

  const updated = await prisma.chapter.update({ where: { id }, data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await prisma.chapter.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete this module. Try removing its topics first." },
      { status: 409 }
    );
  }
}
