import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId");
  if (!certificationId) {
    return NextResponse.json({ error: "certificationId is required" }, { status: 400 });
  }

  const guardrail = await prisma.aiGuardrail.findUnique({ where: { certificationId } });
  return NextResponse.json({ data: guardrail });
}

export async function PUT(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { certificationId, approvedTerminology, instructions } = body as {
    certificationId: string;
    approvedTerminology: string[];
    instructions: string | null;
  };

  if (!certificationId) {
    return NextResponse.json({ error: "certificationId is required" }, { status: 400 });
  }

  const guardrail = await prisma.aiGuardrail.upsert({
    where: { certificationId },
    update: {
      approvedTerminology: approvedTerminology ?? undefined,
      instructions: instructions ?? null,
      updatedBy: session.user.name ?? session.user.email ?? undefined,
    },
    create: {
      certificationId,
      approvedTerminology: approvedTerminology ?? undefined,
      instructions: instructions ?? null,
      updatedBy: session.user.name ?? session.user.email ?? undefined,
    },
  });

  return NextResponse.json({ data: guardrail });
}
