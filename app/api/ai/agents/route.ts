import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";

/** Lightweight list of certifications for the AI tutor's agent picker. Deliberately NOT the
 *  full `/api/study` payload — the picker only needs an identity per agent, not the curriculum. */
export async function GET() {
  try {
    const certifications = await prisma.certification.findMany({
      where: visibleCertificationWhere,
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        color: true,
        _count: { select: { chapters: true } },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ data: certifications });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch agents";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
