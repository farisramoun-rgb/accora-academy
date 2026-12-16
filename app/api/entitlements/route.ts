import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { routeErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";
import { getUserEntitlement, setEntitlements } from "@/services/entitlement.service";
import { invalidateServerCache, withServerCache } from "@/lib/server-cache";

/** Entitlement payloads change only when a plan/grant changes, so a short per-user cache keeps
 *  this off the CPU budget on every topic/study page load. POST below invalidates it. */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    const payload = await withServerCache(`entitlements:${userId}`, CACHE_TTL_MS, async () => {
      const entitlement = await getUserEntitlement(userId);

      const [certifications, grantDetails] = await Promise.all([
        withServerCache("certifications:options", 60_000, () =>
          prisma.certification.findMany({
            where: visibleCertificationWhere,
            select: {
              id: true,
              name: true,
              slug: true,
              books: { select: { id: true, title: true }, orderBy: { order: "asc" } },
            },
            orderBy: { name: "asc" },
          })
        ),
        entitlement.grants.length > 0
          ? prisma.userCertificationAccess.findMany({
              where: { userId },
              include: {
                certification: { select: { id: true, name: true } },
                book: { select: { id: true, title: true } },
              },
            })
          : Promise.resolve([]),
      ]);

      return {
        data: {
          plan: entitlement.plan,
          certAccessType: entitlement.certAccessType,
          maxCertifications: entitlement.maxCertifications,
          languages: entitlement.languages,
          tts: entitlement.tts,
          offlineAccess: entitlement.offlineAccess,
          questionPoolCap: entitlement.questionPoolCap,
          customQuizBuilder: entitlement.customQuizBuilder,
          problemReview: entitlement.problemReview,
          mockExamAccessCount: entitlement.mockExamAccessCount,
          mockExamRetakes: entitlement.mockExamRetakes,
          adaptiveDifficulty: entitlement.adaptiveDifficulty,
          topicBreakdown: entitlement.topicBreakdown,
          passProbability: entitlement.passProbability,
          ticketPriority: entitlement.ticketPriority,
          dedicatedAgent: entitlement.dedicatedAgent,
          currentGrants: grantDetails.map((g) => ({
            certificationId: g.certificationId,
            certificationName: g.certification.name,
            bookId: g.bookId,
            bookTitle: g.book?.title ?? null,
          })),
          certifications,
        },
      };
    });

    return NextResponse.json(payload);
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { selections } = (await request.json()) as {
    selections: { certificationId: string; bookId?: string }[];
  };

  if (!Array.isArray(selections)) {
    return NextResponse.json({ error: "selections must be an array" }, { status: 400 });
  }

  try {
    await setEntitlements(session.user.id, selections);
    invalidateServerCache(`entitlements:${session.user.id}`);
    invalidateServerCache(`overview:${session.user.id}:`);
    invalidateServerCache(`dashboard:${session.user.id}`);
    invalidateServerCache(`dashboard-summary:${session.user.id}`);
    invalidateServerCache(`progress:${session.user.id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
