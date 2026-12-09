import { prisma } from "@/lib/prisma";
import { withServerCache } from "@/lib/server-cache";

export interface PublishedTopic {
  id: string;
  slug: string;
  title: string;
  order: number;
  chapterId: string;
  chapter: {
    slug: string;
    title: string;
    order: number;
    certificationId: string;
    bookId: string;
  };
}

const PUBLISHED_TOPICS_TTL_MS = 60_000;

/**
 * The published catalogue is identical for every user. The dashboard and progress loaders both
 * need it to resolve who can see what, and each used to fetch it inside its own per-user payload:
 * ~62 KB / one Neon round-trip per cold request per user. Sharing it here turns that into one
 * fetch per colo per TTL, which matters most during a cold burst (20 users opening the dashboard
 * at once). It self-heals within a minute of an admin edit, like the other curriculum caches.
 */
export function getPublishedTopics(): Promise<PublishedTopic[]> {
  return withServerCache<PublishedTopic[]>("published-topics", PUBLISHED_TOPICS_TTL_MS, () =>
    prisma.topic.findMany({
      where: { isPublished: true },
      orderBy: { order: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        order: true,
        chapterId: true,
        chapter: {
          select: { slug: true, title: true, order: true, certificationId: true, bookId: true },
        },
      },
    })
  );
}
