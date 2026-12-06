import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listAnnouncements, createAnnouncement } from "@/services/compliance.service";
import { logAudit } from "@/lib/audit-log";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const announcements = await listAnnouncements();
  return NextResponse.json({ data: announcements });
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { title, message } = (await request.json()) as { title?: string; message?: string };
  if (!title?.trim() || !message?.trim()) {
    return NextResponse.json({ error: "Title and message are required" }, { status: 400 });
  }

  const announcement = await createAnnouncement({
    title: title.trim(),
    message: message.trim(),
    sentById: session.user.id,
    sentByName: session.user.name,
  });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "ANNOUNCEMENT_BROADCAST",
    targetLabel: announcement.title,
    metadata: { recipientCount: announcement.recipientCount },
  });

  return NextResponse.json({ data: announcement }, { status: 201 });
}
