import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId") ?? undefined;

  const suggestions = await prisma.contentSuggestion.findMany({
    where: certificationId ? { certificationId } : undefined,
    include: {
      topic: { select: { id: true, title: true } },
      certification: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: suggestions });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { type, topicId, certificationId, content, isApproved } = body;

  if (!type || !content) {
    return NextResponse.json({ error: "type and content are required" }, { status: 400 });
  }

  const created = await prisma.contentSuggestion.create({
    data: {
      type,
      topicId: topicId || null,
      certificationId: certificationId || null,
      content,
      isApproved: !!isApproved,
      createdBy: session.user.name ?? session.user.email ?? undefined,
    },
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
