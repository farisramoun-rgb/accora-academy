import { NextResponse } from "next/server";
import { listActivePricingPlans } from "@/services/monetization.service";

export async function GET() {
  const plans = await listActivePricingPlans();
  return NextResponse.json({ data: plans });
}
