import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { name, description, icon, color, studyHours, difficulty, passRate, eligibility, examSections } = body as {
    name?: string;
    description?: string | null;
    icon?: string | null;
    color?: string | null;
    studyHours?: number | null;
    difficulty?: string | null;
    passRate?: number | null;
    eligibility?: string | null;
    examSections?: string[];
  };

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (description !== undefined) data.description = description;
  if (icon !== undefined) data.icon = icon;
  if (color !== undefined) data.color = color;
  if (studyHours !== undefined) data.studyHours = studyHours;
  if (difficulty !== undefined) data.difficulty = difficulty;
  if (passRate !== undefined) data.passRate = passRate;
  if (eligibility !== undefined) data.eligibility = eligibility;
  if (examSections !== undefined) data.examSections = examSections;

  const updated = await prisma.certification.update({ where: { id }, data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await prisma.certification.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete this certification. Try removing its modules first." },
      { status: 409 }
    );
  }
}
