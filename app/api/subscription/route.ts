import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getSubscription } from "@/services/payment.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const subscription = await getSubscription(session.user.id);

  return NextResponse.json({
    plan: subscription?.plan ?? "STARTER",
    status: subscription?.status ?? "ACTIVE",
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
  });
}
