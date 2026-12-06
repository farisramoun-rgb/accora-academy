import { NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { listSupportAgents } from "@/services/support-ticket.service";

export async function GET() {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const agents = await listSupportAgents();
  return NextResponse.json({ data: agents });
}
