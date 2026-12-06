import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getPoolSize } from "@/services/question-bank.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const certificationId = request.nextUrl.searchParams.get("certificationId");
  if (!certificationId) {
    return NextResponse.json({ error: "certificationId is required" }, { status: 400 });
  }

  const size = await getPoolSize(session.user.id, certificationId);
  return NextResponse.json({ data: { poolSize: size } });
}
