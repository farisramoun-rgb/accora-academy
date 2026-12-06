import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listUserTickets, createTicket } from "@/services/support-ticket.service";
import { getUserEntitlement } from "@/services/entitlement.service";
import type { TicketCategory } from "@prisma/client";

const VALID_CATEGORIES: TicketCategory[] = ["BUG", "BILLING", "CONTENT", "ACCOUNT", "OTHER"];

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await listUserTickets(session.user.id);
  return NextResponse.json({ data: tickets });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { subject, message, category } = (await request.json()) as {
    subject?: string;
    message?: string;
    category?: string;
  };

  if (!subject?.trim() || !message?.trim()) {
    return NextResponse.json({ error: "Subject and message are required" }, { status: 400 });
  }
  const resolvedCategory: TicketCategory =
    category && VALID_CATEGORIES.includes(category as TicketCategory) ? (category as TicketCategory) : "OTHER";

  const entitlement = await getUserEntitlement(session.user.id);

  const ticket = await createTicket({
    userId: session.user.id,
    subject: subject.trim(),
    message: message.trim(),
    category: resolvedCategory,
    priority: entitlement.ticketPriority,
  });

  return NextResponse.json({ data: ticket }, { status: 201 });
}
