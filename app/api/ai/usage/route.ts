import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getAiMessageCount,
  getUserEntitlement,
  getUsageWindowStart,
} from "@/services/entitlement.service";
import { getAiSettings, getUsageSummary } from "@/lib/ai/usage-limits";

function nextWindowReset(window: "day" | "month"): string {
  const now = new Date();
  if (window === "day") {
    const next = new Date(now);
    next.setDate(next.getDate() + 1);
    next.setHours(0, 0, 0, 0);
    return next.toISOString();
  }
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
}

/** Daily usage for the signed-in student. Counts are server-side only. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userId = session.user.id;
    const settings = await getAiSettings();
    const [usage, entitlement] = await Promise.all([
      getUsageSummary(userId, settings),
      getUserEntitlement(userId),
    ]);

    const planLimit = entitlement.aiMessagesPerMonth;
    const planWindow = entitlement.aiMessagesWindow;
    const planUsed =
      planLimit === null
        ? 0
        : await getAiMessageCount(userId, getUsageWindowStart(planWindow));

    const limit = planLimit === null ? usage.requestLimit : Math.min(usage.requestLimit, planLimit);
    const used = planLimit === null ? usage.requestsUsed : Math.max(usage.requestsUsed, planUsed);

    return NextResponse.json(
      {
        data: {
          tutorEnabled: settings.tutorEnabled,
          model: settings.model,
          usage,
          plan: {
            window: planWindow,
            used: planUsed,
            limit: planLimit,
            resetAt: nextWindowReset(planWindow),
          },
          effective: {
            used,
            limit,
            remaining: Math.max(0, limit - used),
            // A monthly plan allowance resets on the 1st, not at the AI day boundary.
            resetAt:
              planLimit !== null && planWindow === "month"
                ? nextWindowReset("month")
                : usage.resetAt,
          },
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Usage information is temporarily unavailable" },
      { status: 503 },
    );
  }
}
