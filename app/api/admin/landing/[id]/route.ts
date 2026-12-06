import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { updateSection, deleteSection } from "@/services/landing.service";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const { content, isVisible } = body as { content?: unknown; isVisible?: boolean };

  try {
    const section = await updateSection(id, { content, isVisible });
    return NextResponse.json({ data: section });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update section";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await deleteSection(id);
    return NextResponse.json({ data: { id } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete section";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
