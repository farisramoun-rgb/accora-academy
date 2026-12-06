import { NextRequest, NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import { searchStudents } from "@/services/support.service";

export async function GET(request: NextRequest) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || undefined;

  const users = await searchStudents(search);
  return NextResponse.json({
    data: users.map((u) => ({
      ...u,
      subscription: u.subscriptions[0] ?? null,
      subscriptions: undefined,
    })),
  });
}
