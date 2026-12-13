import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getSubscription } from "@/services/payment.service";
import { withServerCache } from "@/lib/server-cache";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Short per-user cache: the billing page and pricing cards both poll this on mount, and the
  // only writer is the Polar webhook (which invalidates `subscription:<userId>`). A 15 s TTL
  // keeps repeat navigations off Neon without ever showing a stale plan for long.
  const subscription = await withServerCache(`subscription:${session.user.id}`, 15_000, () =>
    getSubscription(session.user.id)
  );

  return NextResponse.json({
    plan: subscription?.plan ?? "FREE",
    status: subscription?.status ?? "ACTIVE",
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    // Own Polar customer ID for support/debugging; never another user's, safe for the owner.
    polarCustomerId: subscription?.polarCustomerId ?? null,
  });
}
