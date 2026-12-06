import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { certificationIds } = (await request.json()) as { certificationIds: string[] };
  if (!Array.isArray(certificationIds)) {
    return NextResponse.json({ error: "certificationIds must be an array" }, { status: 400 });
  }

  const profile = await prisma.profile.upsert({
    where: { userId: session.user.id },
    update: { certifications: certificationIds },
    create: { userId: session.user.id, certifications: certificationIds },
  });

  return NextResponse.json({ data: profile });
}
