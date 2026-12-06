import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { toggleBookmark } from "@/services/study.service";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { topicId } = await request.json();
  if (!topicId) {
    return NextResponse.json({ error: "topicId is required" }, { status: 400 });
  }

  const bookmarked = await toggleBookmark(session.user.id, topicId);
  return NextResponse.json({ bookmarked });
}
