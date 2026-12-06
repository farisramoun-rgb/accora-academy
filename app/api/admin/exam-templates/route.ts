import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { listTemplates, createTemplate } from "@/services/exam-template.service";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const certificationId = searchParams.get("certificationId") ?? undefined;

  const templates = await listTemplates({ certificationId });
  return NextResponse.json({ data: templates });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  if (!body.title || !body.questionCount) {
    return NextResponse.json({ error: "title and questionCount are required" }, { status: 400 });
  }

  const template = await createTemplate({
    ...body,
    createdBy: session.user.name ?? session.user.email ?? undefined,
  });

  return NextResponse.json({ data: template }, { status: 201 });
}
