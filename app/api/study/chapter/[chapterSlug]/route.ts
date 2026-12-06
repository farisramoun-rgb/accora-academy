import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getChapterBySlug } from "@/services/study.service";
import { canAccessBook } from "@/services/entitlement.service";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chapterSlug: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chapterSlug } = await params;
  const chapter = await getChapterBySlug(chapterSlug);
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const hasAccess = await canAccessBook(session.user.id, chapter.bookId);
  if (!hasAccess) {
    return NextResponse.json(
      { error: "Your plan doesn't include this certification. Upgrade or choose it in Settings > Billing." },
      { status: 403 }
    );
  }

  const progressRows = await prisma.studyProgress.findMany({
    where: { userId: session.user.id, topicId: { in: chapter.topics.map((t) => t.id) } },
  });
  const progressByTopic = new Map(progressRows.map((p) => [p.topicId, p]));

  return NextResponse.json({
    data: {
      ...chapter,
      topics: chapter.topics.map((topic) => ({
        ...topic,
        progress: progressByTopic.get(topic.id) ?? null,
      })),
    },
  });
}
