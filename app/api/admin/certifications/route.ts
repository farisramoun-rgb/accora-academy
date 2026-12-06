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

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const certifications = await prisma.certification.findMany({
    include: {
      books: { select: { id: true } },
      chapters: { select: { id: true, topics: { select: { id: true } } } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    data: certifications.map((c) => ({
      ...c,
      bookCount: c.books.length,
      chapterCount: c.chapters.length,
      topicCount: c.chapters.reduce((sum, ch) => sum + ch.topics.length, 0),
      books: undefined,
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
  const { name, description, icon, color, studyHours, difficulty, passRate, eligibility, examSections } = body as {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    studyHours?: number | null;
    difficulty?: string | null;
    passRate?: number | null;
    eligibility?: string | null;
    examSections?: string[];
  };

  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  let slug = slugify(name);
  const existing = await prisma.certification.findUnique({ where: { slug } });
  if (existing) slug = `${slug}-${Date.now()}`;

  const created = await prisma.certification.create({
    data: {
      name,
      slug,
      description: description || null,
      icon: icon || null,
      color: color || null,
      studyHours: studyHours ?? null,
      difficulty: difficulty || null,
      passRate: passRate ?? null,
      eligibility: eligibility || null,
      examSections: examSections ?? [],
    },
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
