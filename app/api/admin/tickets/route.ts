import { NextRequest, NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { listAllTickets } from "@/services/support-ticket.service";
import type { TicketStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as TicketStatus | null;
  const search = searchParams.get("search") ?? undefined;

  const tickets = await listAllTickets({ status: status ?? undefined, search });
  return NextResponse.json({ data: tickets });
}
