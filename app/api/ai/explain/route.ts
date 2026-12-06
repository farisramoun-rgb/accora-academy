import { NextRequest, NextResponse } from "next/server";
import { explain } from "@/services/ai.service";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { concept, context } = body;

    if (!concept) {
      return NextResponse.json(
        { error: "Concept is required" },
        { status: 400 }
      );
    }

    const response = await explain(concept, context);

    return NextResponse.json({ data: response });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Explain failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
