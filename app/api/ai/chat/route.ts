import { NextRequest, NextResponse } from "next/server";
import { chat } from "@/services/ai.service";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserEntitlement, getAiMessageCount, getUsageWindowStart } from "@/services/entitlement.service";
import { PLANS } from "@/lib/stripe";
import { getSkill } from "@/lib/ai/skills";
import type { StoredMessage, ChatMode } from "@/types/chat";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { message, history, topicId, sessionId, imageDataUrl, mode, skill, certificationId } = body as {
      message: string;
      history?: { role: "user" | "assistant"; content: string }[];
      topicId?: string;
      sessionId?: string;
      imageDataUrl?: string;
      mode?: ChatMode;
      skill?: string;
      certificationId?: string;
    };

    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // The skill drives the session's mode (tab routing on resume falls out of that for free).
    const resolvedSkill = getSkill(skill);
    const resolvedMode = (mode ?? resolvedSkill.mode) as ChatMode;
    // Certifications are user-chosen; a bogus id just degrades to the general agent.
    const resolvedCertificationId = certificationId && typeof certificationId === "string" ? certificationId : undefined;

    const entitlement = await getUserEntitlement(session.user.id);
    if (entitlement.aiMessagesPerMonth !== null) {
      const since = getUsageWindowStart(entitlement.aiMessagesWindow);
      const used = await getAiMessageCount(session.user.id, since);
      if (used >= entitlement.aiMessagesPerMonth) {
        const periodLabel = entitlement.aiMessagesWindow === "day" ? "today" : "this month";
        return NextResponse.json(
          {
            error: `You've used all ${entitlement.aiMessagesPerMonth} AI tutor messages included in the ${PLANS[entitlement.plan].name} plan ${periodLabel}. Upgrade for unlimited AI tutor access.`,
          },
          { status: 403 }
        );
      }
    }

    const response = await chat({ message, history, topicId, imageDataUrl, skill: resolvedSkill.id, certificationId: resolvedCertificationId });

    let resolvedSessionId = sessionId;
    const now = new Date().toISOString();
    const newMessages: StoredMessage[] = [
      { role: "user", content: message, timestamp: now, imageDataUrl },
      {
        role: "assistant",
        content: response.content,
        timestamp: now,
        ...(response.sources.length > 0 ? { sources: response.sources } : {}),
      },
    ];

    if (resolvedSessionId) {
      const existing = await prisma.chatSession.findFirst({
        where: { id: resolvedSessionId, userId: session.user.id },
      });
      if (existing) {
        const priorMessages = Array.isArray(existing.messages)
          ? (existing.messages as unknown as StoredMessage[])
          : [];
        const isDefaultTitle = existing.title === "New Chat";
        await prisma.chatSession.update({
          where: { id: existing.id },
          data: {
            messages: [...priorMessages, ...newMessages] as unknown as object,
            title: isDefaultTitle ? message.slice(0, 60) : existing.title,
          },
        });
      } else {
        resolvedSessionId = undefined;
      }
    }

    if (!resolvedSessionId) {
      const created = await prisma.chatSession.create({
        data: {
          userId: session.user.id,
          mode: resolvedMode,
          skill: resolvedSkill.id,
          certificationId: resolvedCertificationId,
          topicId: topicId ?? null,
          title: message.slice(0, 60),
          messages: newMessages as unknown as object,
        },
      });
      resolvedSessionId = created.id;
    }

    return NextResponse.json({
      content: response.content,
      sources: response.sources,
      sessionId: resolvedSessionId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
