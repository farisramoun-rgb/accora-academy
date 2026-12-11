import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit-log";
import {
  AI_DEFAULTS,
  AI_LIMIT_BOUNDS,
  getAiSettings,
} from "@/lib/ai/usage-limits";
import { FREE_MODELS, isFreeModel } from "@/lib/ai/experiential-labs";

const freeModel = z.string().refine(isFreeModel, {
  message: "Only models included in the Free plan may be selected",
});

const settingsSchema = z
  .object({
    tutorEnabled: z.boolean(),
    model: freeModel,
    fallbackEnabled: z.boolean(),
    fallbackModel: freeModel,
    perStudentDailyRequests: z.number().int().min(AI_LIMIT_BOUNDS.perStudentDailyRequests.min).max(AI_LIMIT_BOUNDS.perStudentDailyRequests.max),
    perStudentDailyTokens: z.number().int().min(AI_LIMIT_BOUNDS.perStudentDailyTokens.min).max(AI_LIMIT_BOUNDS.perStudentDailyTokens.max),
    maxInputTokens: z.number().int().min(AI_LIMIT_BOUNDS.maxInputTokens.min).max(AI_LIMIT_BOUNDS.maxInputTokens.max),
    maxOutputTokens: z.number().int().min(AI_LIMIT_BOUNDS.maxOutputTokens.min).max(AI_LIMIT_BOUNDS.maxOutputTokens.max),
    globalDailyRequests: z.number().int().min(AI_LIMIT_BOUNDS.globalDailyRequests.min).max(AI_LIMIT_BOUNDS.globalDailyRequests.max),
    globalDailyTokens: z.number().int().min(AI_LIMIT_BOUNDS.globalDailyTokens.min).max(AI_LIMIT_BOUNDS.globalDailyTokens.max),
    maxConcurrent: z.number().int().min(AI_LIMIT_BOUNDS.maxConcurrent.min).max(AI_LIMIT_BOUNDS.maxConcurrent.max),
    requestTimeoutMs: z.number().int().min(AI_LIMIT_BOUNDS.requestTimeoutMs.min).max(AI_LIMIT_BOUNDS.requestTimeoutMs.max),
  })
  .strict();

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = await getAiSettings();
  return NextResponse.json(
    {
      data: {
        settings,
        defaults: AI_DEFAULTS,
        bounds: AI_LIMIT_BOUNDS,
        models: FREE_MODELS,
        providerConfigured: Boolean(process.env.EXPERIENTIAL_LABS_API_KEY),
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid AI settings" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const q = (value: number) => Math.round(value);

  const saved = await prisma.aiSetting.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      tutorEnabled: data.tutorEnabled,
      model: data.model,
      fallbackEnabled: data.fallbackEnabled,
      fallbackModel: data.fallbackModel,
      perStudentDailyRequests: q(data.perStudentDailyRequests),
      perStudentDailyTokens: q(data.perStudentDailyTokens),
      maxInputTokens: q(data.maxInputTokens),
      maxOutputTokens: q(data.maxOutputTokens),
      globalDailyRequests: q(data.globalDailyRequests),
      globalDailyTokens: q(data.globalDailyTokens),
      maxConcurrent: q(data.maxConcurrent),
      requestTimeoutMs: q(data.requestTimeoutMs),
      updatedBy: session.user.id,
    },
    update: {
      tutorEnabled: data.tutorEnabled,
      model: data.model,
      fallbackEnabled: data.fallbackEnabled,
      fallbackModel: data.fallbackModel,
      perStudentDailyRequests: q(data.perStudentDailyRequests),
      perStudentDailyTokens: q(data.perStudentDailyTokens),
      maxInputTokens: q(data.maxInputTokens),
      maxOutputTokens: q(data.maxOutputTokens),
      globalDailyRequests: q(data.globalDailyRequests),
      globalDailyTokens: q(data.globalDailyTokens),
      maxConcurrent: q(data.maxConcurrent),
      requestTimeoutMs: q(data.requestTimeoutMs),
      updatedBy: session.user.id,
    },
  });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "AI_SETTINGS_UPDATE",
    metadata: {
      tutorEnabled: saved.tutorEnabled,
      model: saved.model,
      fallbackEnabled: saved.fallbackEnabled,
      fallbackModel: saved.fallbackModel,
      perStudentDailyRequests: saved.perStudentDailyRequests,
      perStudentDailyTokens: saved.perStudentDailyTokens,
      maxInputTokens: saved.maxInputTokens,
      maxOutputTokens: saved.maxOutputTokens,
      globalDailyRequests: saved.globalDailyRequests,
      globalDailyTokens: saved.globalDailyTokens,
      maxConcurrent: saved.maxConcurrent,
      requestTimeoutMs: saved.requestTimeoutMs,
    },
  });

  return NextResponse.json({ data: await getAiSettings() });
}
