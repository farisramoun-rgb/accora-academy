import { prisma } from "@/lib/prisma";
import type { AttachmentKind } from "@prisma/client";

const TOPIC_KINDS: AttachmentKind[] = ["SLIDES", "WORKED_EXAMPLE", "REFERENCE_CARD"];
const CHAPTER_KINDS: AttachmentKind[] = ["FORMULA_SHEET", "REFERENCE_CARD"];

export async function getTopicAttachments(topicId: string) {
  return prisma.attachment.findMany({ where: { topicId }, orderBy: { order: "asc" } });
}

export async function getChapterAttachments(chapterId: string) {
  return prisma.attachment.findMany({ where: { chapterId }, orderBy: { order: "asc" } });
}

export async function createAttachment(input: {
  kind: AttachmentKind;
  label: string;
  url: string;
  topicId?: string;
  chapterId?: string;
}) {
  const { kind, label, url, topicId, chapterId } = input;

  if (!label.trim() || !url.trim()) {
    throw new Error("Label and URL are required.");
  }
  if (!!topicId === !!chapterId) {
    throw new Error("An attachment must belong to exactly one of a topic or a chapter.");
  }
  if (topicId && !TOPIC_KINDS.includes(kind)) {
    throw new Error(`${kind} attachments can't be attached to a topic.`);
  }
  if (chapterId && !CHAPTER_KINDS.includes(kind)) {
    throw new Error(`${kind} attachments can't be attached to a chapter.`);
  }

  return prisma.attachment.create({
    data: { kind, label: label.trim(), url: url.trim(), topicId, chapterId },
  });
}

export async function deleteAttachment(id: string) {
  await prisma.attachment.delete({ where: { id } });
}
