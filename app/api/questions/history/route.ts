import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserEntitlement } from "@/services/entitlement.service";
import { getQuestionHistory } from "@/services/question-review.service";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const entitlement = await getUserEntitlement(session.user.id);
  if (!entitlement.problemReview) {
    return NextResponse.json(
      { error: "Problem history log requires the Pro plan or higher." },
      { status: 403 }
    );
  }

  const history = await getQuestionHistory(session.user.id);
  return NextResponse.json({ data: history });
}
