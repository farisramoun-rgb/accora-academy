import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { withServerCache } from "@/lib/server-cache";

/** Cached per user for 30 s — the topbar bell and the notifications page both request this on
 *  every navigation. Read mutations invalidate the key below. */
const CACHE_TTL_MS = 30_000;

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await withServerCache(`notifications:${session.user.id}`, CACHE_TTL_MS, () =>
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    })
  );

  return NextResponse.json({ data });
}
