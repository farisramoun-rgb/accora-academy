import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserTicket, addReply } from "@/services/support-ticket.service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const ticket = await getUserTicket(session.user.id, id);
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }
  if (ticket.status === "CLOSED") {
    return NextResponse.json({ error: "This ticket is closed" }, { status: 400 });
  }

  const { message } = (await request.json()) as { message?: string };
  if (!message?.trim()) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const reply = await addReply({
    ticketId: id,
    authorId: session.user.id,
    authorName: session.user.name,
    isStaff: false,
    message: message.trim(),
  });

  return NextResponse.json({ data: reply }, { status: 201 });
}
