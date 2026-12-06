import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { getChapterAttachments, getTopicAttachments, createAttachment } from "@/services/attachment.service";
import type { AttachmentKind } from "@prisma/client";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const topicId = request.nextUrl.searchParams.get("topicId");
  const chapterId = request.nextUrl.searchParams.get("chapterId");

  if (!!topicId === !!chapterId) {
    return NextResponse.json({ error: "Pass exactly one of topicId or chapterId." }, { status: 400 });
  }

  const attachments = topicId ? await getTopicAttachments(topicId) : await getChapterAttachments(chapterId!);
  return NextResponse.json({ data: attachments });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { kind, label, url, topicId, chapterId } = body as {
    kind: AttachmentKind;
    label: string;
    url: string;
    topicId?: string;
    chapterId?: string;
  };

  try {
    const attachment = await createAttachment({ kind, label, url, topicId, chapterId });
    return NextResponse.json({ data: attachment });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create attachment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
