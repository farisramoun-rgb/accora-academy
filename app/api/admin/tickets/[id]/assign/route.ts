import { NextRequest, NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { assignAgent } from "@/services/support-ticket.service";
import { logAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { agentId } = (await request.json()) as { agentId: string | null };

  const existing = await prisma.supportTicket.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const updated = await assignAgent(id, agentId);

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "TICKET_ASSIGN_AGENT",
    targetUserId: existing.userId,
    targetLabel: existing.subject,
    metadata: { agentId },
  });

  return NextResponse.json({ data: updated });
}
