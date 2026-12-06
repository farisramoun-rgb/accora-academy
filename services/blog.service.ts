import { prisma } from "@/lib/prisma";
import type { BlogCategory, Prisma } from "@prisma/client";

const WORDS_PER_MINUTE = 200;

/** Computed at save time from the Markdown source, per the spec — never hand-entered. */
export function computeReadMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Published posts only, newest first — optionally scoped to one category. Used by the public
 * listing page; the featured/grid split is decided by the caller (the featured post depends on
 * the currently filtered set, so it isn't baked into this query). */
export async function listPublishedPosts(category?: BlogCategory) {
  return prisma.blogPost.findMany({
    where: { published: true, ...(category ? { category } : {}) },
    orderBy: { publishedAt: "desc" },
  });
}

/** A single published post by slug — returns null for unpublished or missing slugs, so the
 * detail page can 404 either case identically (no distinction leaked to an anonymous visitor
 * between "doesn't exist" and "isn't published yet"). */
export async function getPublishedPostBySlug(slug: string) {
  return prisma.blogPost.findFirst({ where: { slug, published: true } });
}

/** Up to `limit` other published posts, most recent first. Same-category posts come first;
 *  when the category is thin (e.g. a certification has a single article), the remainder is
 *  backfilled from other categories so the rail is never needlessly empty — the caller can
 *  detect the backfill (any post with a different category) and relabel the section. */
export async function getRelatedPosts(category: BlogCategory, excludePostId: string, limit = 3) {
  const sameCategory = await prisma.blogPost.findMany({
    where: { category, published: true, id: { not: excludePostId } },
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
  if (sameCategory.length >= limit) return sameCategory;

  const fill = await prisma.blogPost.findMany({
    where: { published: true, id: { notIn: [excludePostId, ...sameCategory.map((p) => p.id)] } },
    orderBy: { publishedAt: "desc" },
    take: limit - sameCategory.length,
  });
  return [...sameCategory, ...fill];
}

/** Chronological neighbors among published posts, for prev/next navigation on the detail page. */
export async function getPostNeighbors(post: { id: string; publishedAt: Date | null }) {
  const anchor = post.publishedAt ?? new Date(0);
  const [next, prev] = await Promise.all([
    prisma.blogPost.findFirst({
      where: { published: true, id: { not: post.id }, publishedAt: { gt: anchor } },
      orderBy: { publishedAt: "asc" },
      select: { slug: true, title: true },
    }),
    prisma.blogPost.findFirst({
      where: { published: true, id: { not: post.id }, publishedAt: { lt: anchor } },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true },
    }),
  ]);
  return { prev, next };
}

/** Published post counts per category — powers the count chips on the blog listing filters. */
export async function getPublishedPostCounts() {
  const groups = await prisma.blogPost.groupBy({
    by: ["category"],
    where: { published: true },
    _count: { category: true },
  });
  return Object.fromEntries(groups.map((g) => [g.category, g._count.category])) as Record<BlogCategory, number>;
}

/** All posts regardless of published state — admin list view only. */
export async function listAllPosts() {
  return prisma.blogPost.findMany({ orderBy: { createdAt: "desc" } });
}

export async function getPostById(id: string) {
  return prisma.blogPost.findUnique({ where: { id } });
}

interface BlogPostInput {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  authorName?: string;
  published?: boolean;
  featured?: boolean;
}

/** Setting `featured: true` clears it on every other post in the same transaction — the schema
 * itself doesn't enforce "only one featured post" (per the spec), this service call is the only
 * place that invariant is upheld. */
async function createOrUpdateWithFeaturedExclusivity<T extends { id: string }>(
  op: (tx: Prisma.TransactionClient) => Promise<T>,
  makeFeatured: boolean | undefined
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const post = await op(tx);
    if (makeFeatured) {
      await tx.blogPost.updateMany({
        where: { id: { not: post.id }, featured: true },
        data: { featured: false },
      });
    }
    return post;
  });
}

export async function createPost(input: BlogPostInput) {
  const readMinutes = computeReadMinutes(input.content);
  return createOrUpdateWithFeaturedExclusivity(
    (tx) =>
      tx.blogPost.create({
        data: {
          slug: input.slug,
          title: input.title,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category,
          authorName: input.authorName?.trim() || "Accora Team",
          published: input.published ?? false,
          publishedAt: input.published ? new Date() : null,
          featured: input.featured ?? false,
          readMinutes,
        },
      }),
    input.featured
  );
}

export async function updatePost(id: string, input: Partial<BlogPostInput>) {
  const existing = await prisma.blogPost.findUniqueOrThrow({ where: { id } });
  const nextContent = input.content ?? existing.content;
  const wasPublished = existing.published;
  const willBePublished = input.published ?? existing.published;

  return createOrUpdateWithFeaturedExclusivity(
    (tx) =>
      tx.blogPost.update({
        where: { id },
        data: {
          slug: input.slug,
          title: input.title,
          excerpt: input.excerpt,
          content: input.content,
          category: input.category,
          authorName: input.authorName?.trim() || undefined,
          published: input.published,
          // First time a post goes from unpublished -> published, stamp publishedAt "now" —
          // never overwritten on subsequent edits, so the real publish date is preserved.
          publishedAt: !wasPublished && willBePublished ? new Date() : undefined,
          featured: input.featured,
          readMinutes: input.content ? computeReadMinutes(nextContent) : undefined,
        },
      }),
    input.featured
  );
}

export async function deletePost(id: string) {
  return prisma.blogPost.delete({ where: { id } });
}
