import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserEntitlement } from "@/services/entitlement.service";
import { getFlaggedQuestions } from "@/services/question-review.service";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const entitlement = await getUserEntitlement(session.user.id);
  if (!entitlement.problemReview) {
    return NextResponse.json(
      { error: "Flagging problems for review requires the Pro plan or higher." },
      { status: 403 }
    );
  }

  const flagged = await getFlaggedQuestions(session.user.id);
  return NextResponse.json({ data: flagged });
}
