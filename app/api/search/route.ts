import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ data: { topics: [], certifications: [], examTemplates: [] } });
  }

  const [topics, certifications, examTemplates] = await Promise.all([
    prisma.topic.findMany({
      where: { title: { contains: q, mode: "insensitive" }, isPublished: true },
      select: {
        id: true,
        slug: true,
        title: true,
        chapterId: true,
        chapter: { select: { slug: true, title: true, certification: { select: { name: true } } } },
      },
      take: 5,
    }),
    prisma.certification.findMany({
      where: { name: { contains: q, mode: "insensitive" }, ...visibleCertificationWhere },
      select: { id: true, name: true, slug: true },
      take: 3,
    }),
    prisma.examTemplate.findMany({
      where: { title: { contains: q, mode: "insensitive" }, isPublished: true },
      select: { id: true, title: true, certification: { select: { name: true } } },
      take: 3,
    }),
  ]);

  return NextResponse.json({
    data: {
      topics: topics.map((t) => ({
        id: t.id,
        slug: t.slug,
        title: t.title,
        chapterId: t.chapterId,
        chapterSlug: t.chapter.slug,
        context: [t.chapter.certification?.name, t.chapter.title].filter(Boolean).join(" · "),
      })),
      certifications: certifications.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      examTemplates: examTemplates.map((e) => ({
        id: e.id,
        title: e.title,
        context: e.certification?.name ?? null,
      })),
    },
  });
}
