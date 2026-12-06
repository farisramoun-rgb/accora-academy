import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserEntitlement } from "@/services/entitlement.service";
import { estimatePassProbability } from "@/services/exam.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const certificationId = request.nextUrl.searchParams.get("certificationId");
  if (!certificationId) {
    return NextResponse.json({ error: "certificationId is required" }, { status: 400 });
  }

  const entitlement = await getUserEntitlement(session.user.id);
  if (!entitlement.passProbability) {
    return NextResponse.json(
      { error: "Pass probability estimate requires the Pro plan or higher." },
      { status: 403 }
    );
  }

  const estimate = await estimatePassProbability(session.user.id, certificationId);
  return NextResponse.json({ data: estimate });
}
