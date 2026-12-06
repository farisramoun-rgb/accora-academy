import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listPricingPlans } from "@/services/monetization.service";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const plans = await listPricingPlans();
  return NextResponse.json({ data: plans });
}
