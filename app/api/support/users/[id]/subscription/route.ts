import { NextResponse } from "next/server";
import { requireSupportSession } from "@/lib/auth";
import {
  changePlan,
  issueCredit,
  extendTrial,
  cancelSubscription,
  reactivateSubscription,
} from "@/services/support-actions.service";
import type { PlanType } from "@/lib/stripe";

const VALID_PLANS: PlanType[] = ["FREE", "STARTER", "PRO", "ELITE", "UNLIMITED"];

type Body =
  | { action: "CHANGE_PLAN"; plan: PlanType }
  | { action: "ISSUE_CREDIT"; amountCents: number; reason: string }
  | { action: "EXTEND_TRIAL"; days: number }
  | { action: "CANCEL" }
  | { action: "REACTIVATE" };

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSupportSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as Partial<Body> & { action?: string };
  const actor = { actorId: session.user.id, actorName: session.user.name };

  try {
    switch (body.action) {
      case "CHANGE_PLAN": {
        if (!body.plan || !VALID_PLANS.includes(body.plan)) {
          return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
        }
        const data = await changePlan(id, body.plan, actor.actorId, actor.actorName);
        return NextResponse.json({ data });
      }
      case "ISSUE_CREDIT": {
        if (typeof body.amountCents !== "number" || !body.reason?.trim()) {
          return NextResponse.json({ error: "amountCents and reason are required" }, { status: 400 });
        }
        await issueCredit(id, body.amountCents, body.reason.trim(), actor.actorId, actor.actorName);
        return NextResponse.json({ data: { success: true } });
      }
      case "EXTEND_TRIAL": {
        if (typeof body.days !== "number") {
          return NextResponse.json({ error: "days is required" }, { status: 400 });
        }
        const data = await extendTrial(id, body.days, actor.actorId, actor.actorName);
        return NextResponse.json({ data });
      }
      case "CANCEL": {
        const data = await cancelSubscription(id, actor.actorId, actor.actorName);
        return NextResponse.json({ data });
      }
      case "REACTIVATE": {
        const data = await reactivateSubscription(id, actor.actorId, actor.actorName);
        return NextResponse.json({ data });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Operation failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
