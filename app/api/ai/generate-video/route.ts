import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { topic, script } = body;

    if (!topic || !script) {
      return NextResponse.json(
        { error: "Topic and script are required" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: "Video generation is a premium feature coming soon",
      topic,
      estimatedTime: "2-3 minutes",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Video generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
