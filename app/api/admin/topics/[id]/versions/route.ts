import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const versions = await prisma.topicVersion.findMany({
    where: { topicId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ data: versions });
}
