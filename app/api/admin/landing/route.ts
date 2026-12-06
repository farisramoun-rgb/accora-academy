import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import {
  listPageSections,
  createSection,
  reorderSections,
} from "@/services/landing.service";

export async function GET(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const page = request.nextUrl.searchParams.get("page") ?? "home";
  const sections = await listPageSections(page);
  return NextResponse.json({ data: sections });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { page = "home", type } = body as { page?: string; type?: string };

  if (!type) {
    return NextResponse.json({ error: "type is required" }, { status: 400 });
  }

  try {
    const section = await createSection(page, type);
    return NextResponse.json({ data: section }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create section";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// Reorder: body { page, orderedIds: string[] }
export async function PUT(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { page = "home", orderedIds } = body as { page?: string; orderedIds?: string[] };

  if (!Array.isArray(orderedIds)) {
    return NextResponse.json({ error: "orderedIds must be an array" }, { status: 400 });
  }

  const sections = await reorderSections(page, orderedIds);
  return NextResponse.json({ data: sections });
}
