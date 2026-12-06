import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { setTemplatePool } from "@/services/exam-template.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { questionIds } = (await request.json()) as { questionIds: string[] };
  if (!Array.isArray(questionIds)) {
    return NextResponse.json({ error: "questionIds must be an array" }, { status: 400 });
  }

  await setTemplatePool(id, questionIds);
  return NextResponse.json({ success: true });
}
