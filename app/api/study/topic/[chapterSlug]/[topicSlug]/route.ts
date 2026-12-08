import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getTopicBySlugs, updateStudyProgress, getChapterLockStatus } from "@/services/study.service";
import { canAccessTopic } from "@/services/entitlement.service";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chapterSlug: string; topicSlug: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chapterSlug, topicSlug } = await params;
  const topic = await getTopicBySlugs(chapterSlug, topicSlug);
  if (!topic) {
    return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  }
  const topicId = topic.id;

  // Admins/editors previewing their own authored content skip the student-facing plan/lock
  // gates entirely (those exist to protect entitlement boundaries, not to block the people
  // writing the content), and don't have their own study progress mutated by just looking.
  const isPreviewer = session.user.role === "ADMIN" || session.user.role === "EDITOR";

  if (!isPreviewer) {
    const hasAccess = await canAccessTopic(session.user.id, topicId);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "Your plan doesn't include this certification. Upgrade or choose it in Settings > Billing." },
        { status: 403 }
      );
    }

    const lockStatus = await getChapterLockStatus(session.user.id, topic.chapterId, {
      prerequisiteChapterId: topic.chapter.prerequisiteChapterId,
      unlockThreshold: topic.chapter.unlockThreshold,
      prerequisiteTitle: topic.chapter.prerequisiteChapter?.title ?? null,
    });
    if (lockStatus.isLocked) {
      return NextResponse.json(
        {
          error: `Complete "${lockStatus.prerequisiteTitle}" to ${lockStatus.requiredPercent}% to unlock this module.`,
          lockStatus,
        },
        { status: 403 }
      );
    }
  }

  let progress = await prisma.studyProgress.findUnique({
    where: { userId_topicId: { userId: session.user.id, topicId } },
  });
  if (!isPreviewer && (!progress || progress.status === "NOT_STARTED")) {
    progress = await updateStudyProgress(session.user.id, topicId, "IN_PROGRESS");
  }

  const [bookmark, siblings] = await Promise.all([
    prisma.bookmark.findUnique({
      where: { userId_topicId: { userId: session.user.id, topicId } },
    }),
    prisma.topic.findMany({
      where: { chapterId: topic.chapterId },
      orderBy: { order: "asc" },
      select: { id: true, slug: true, order: true },
    }),
  ]);
  const index = siblings.findIndex((t) => t.id === topicId);
  const previousTopicSlug = index > 0 ? siblings[index - 1].slug : null;
  const nextTopicSlug = index >= 0 && index < siblings.length - 1 ? siblings[index + 1].slug : null;

  return NextResponse.json({
    data: {
      ...topic,
      progress,
      isBookmarked: !!bookmark,
      previousTopicSlug,
      nextTopicSlug,
    },
  });
}
