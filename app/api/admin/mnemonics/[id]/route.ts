import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { type, topicId, certificationId, content, isApproved } = body;

  const data: Record<string, unknown> = {};
  if (type !== undefined) data.type = type;
  if (topicId !== undefined) data.topicId = topicId || null;
  if (certificationId !== undefined) data.certificationId = certificationId || null;
  if (content !== undefined) data.content = content;
  if (isApproved !== undefined) data.isApproved = isApproved;

  const updated = await prisma.contentSuggestion.update({ where: { id }, data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.contentSuggestion.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
