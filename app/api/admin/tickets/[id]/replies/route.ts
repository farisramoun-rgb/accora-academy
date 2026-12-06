import { NextRequest, NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { addReply } from "@/services/support-ticket.service";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.supportTicket.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const { message, isInternal } = (await request.json()) as { message?: string; isInternal?: boolean };
  if (!message?.trim()) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const reply = await addReply({
    ticketId: id,
    authorId: session.user.id,
    authorName: session.user.name,
    isStaff: true,
    isInternal: isInternal === true,
    message: message.trim(),
  });

  return NextResponse.json({ data: reply }, { status: 201 });
}
