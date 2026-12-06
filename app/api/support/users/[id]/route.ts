import { NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserDiagnostics } from "@/services/support.service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, status: true, image: true, createdAt: true, lastActiveAt: true, role: true },
  });
  // Denied by design: a support agent can only look up student accounts, never staff accounts
  // (own or otherwise) — see the "other agents' accounts" restriction in the CS role spec.
  if (!user || user.role !== "USER") {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const diagnostics = await getUserDiagnostics(id);
  return NextResponse.json({ data: { user, diagnostics } });
}
