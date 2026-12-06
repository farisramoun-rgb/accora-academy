import { NextRequest, NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { updateTicketStatus } from "@/services/support-ticket.service";
import { logAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import type { TicketStatus, TicketPriority } from "@prisma/client";

const VALID_STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const VALID_PRIORITIES: TicketPriority[] = ["LOW", "NORMAL", "HIGH", "URGENT"];

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { status, priority } = (await request.json()) as { status?: string; priority?: string };

  if (status && !VALID_STATUSES.includes(status as TicketStatus)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  if (priority && !VALID_PRIORITIES.includes(priority as TicketPriority)) {
    return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
  }

  const existing = await prisma.supportTicket.findUnique({ where: { id }, include: { user: true } });
  if (!existing) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const updated = await updateTicketStatus(
    id,
    (status as TicketStatus) ?? existing.status,
    priority as TicketPriority | undefined
  );

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "TICKET_STATUS_UPDATE",
    targetUserId: existing.userId,
    targetLabel: existing.subject,
    metadata: { from: existing.status, to: status, priority },
  });

  return NextResponse.json({ data: updated });
}
