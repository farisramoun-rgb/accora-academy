import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserEntitlement, setEntitlements } from "@/services/entitlement.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const entitlement = await getUserEntitlement(session.user.id);

  const [certifications, grantDetails] = await Promise.all([
    prisma.certification.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        books: { select: { id: true, title: true }, orderBy: { order: "asc" } },
      },
      orderBy: { name: "asc" },
    }),
    entitlement.grants.length > 0
      ? prisma.userCertificationAccess.findMany({
          where: { userId: session.user.id },
          include: {
            certification: { select: { id: true, name: true } },
            book: { select: { id: true, title: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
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
  });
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
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
