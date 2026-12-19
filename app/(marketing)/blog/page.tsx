import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { listPublishedPosts, getPublishedPostCounts } from "@/services/blog.service";
import { CategoryThumbnail, CategoryBadge, BLOG_CATEGORIES, CATEGORY_META } from "@/components/blog/category";
import { AuthorAvatar } from "@/components/blog/author-avatar";
import { NewsletterForm } from "@/components/blog/newsletter-form";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import type { BlogCategory } from "@prisma/client";

export const metadata: Metadata = {
  title: "The Accora blog | Accora Academy",
  description: "Study strategies, exam breakdowns, and certification guides.",
  alternates: { types: { "application/rss+xml": [{ url: "/rss.xml", title: "The Accora blog (RSS)" }] } },
};

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category: categoryParam } = await searchParams;
  const activeCategory =
    categoryParam && BLOG_CATEGORIES.includes(categoryParam as BlogCategory) ? (categoryParam as BlogCategory) : undefined;

  const posts = await listPublishedPosts(activeCategory);
  const counts = await getPublishedPostCounts();

  // "Featured" is an editorial flag set in the admin — when no post carries it, the newest post
  // takes the hero slot, but it must be labelled "Latest post", not "Featured", so the page
  // never claims an editorial pick that wasn't actually made.
  const editoriallyFeatured = posts.find((p) => p.featured) ?? null;
  const featured = editoriallyFeatured ?? posts[0] ?? null;
  const featuredIsFallback = !!featured && !editoriallyFeatured;
  const gridPosts = featured ? posts.filter((p) => p.id !== featured.id) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
        ]}
      />

      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">The Accora blog</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Study strategies, exam breakdowns, and certification guides
        </p>
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-2">
        <Link
          href="/blog"
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-medium transition-colors motion-reduce:transition-none",
            !activeCategory
              ? "bg-primary text-primary-foreground"
              : "border text-muted-foreground hover:text-foreground"
          )}
        >
          All
          <span className="ml-1.5 tabular-nums opacity-75">{posts.length}</span>
        </Link>
        {BLOG_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/blog?category=${c}`}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors motion-reduce:transition-none",
              activeCategory === c
                ? "bg-primary text-primary-foreground"
                : "border text-muted-foreground hover:text-foreground"
            )}
          >
            {CATEGORY_META[c].label}
            <span className="ml-1.5 tabular-nums opacity-75">{counts[c] ?? 0}</span>
          </Link>
        ))}
      </div>

      {!featured ? (
        <p className="mt-16 text-center text-sm text-muted-foreground">No posts in this category yet.</p>
      ) : (
        <>
          <RevealOnScroll delay={0.05}>
            <Link
              href={`/blog/${featured.slug}`}
              className="mt-12 grid overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none sm:grid-cols-2"
            >
              <CategoryThumbnail category={featured.category} className="h-56 sm:h-full" iconClassName="h-16 w-16" />
              <div className="flex flex-col justify-center p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{featuredIsFallback ? "Latest post" : "Featured"}</Badge>
                  <CategoryBadge category={featured.category} />
                </div>
                <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{featured.title}</h2>
                <p className="mt-3 text-muted-foreground">{featured.excerpt}</p>
                <div className="mt-6 flex items-center gap-3">
                  <AuthorAvatar name={featured.authorName} />
                  <div className="text-sm">
                    <p className="font-medium">{featured.authorName}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {featured.publishedAt ? formatDate(featured.publishedAt) : ""}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {featured.readMinutes} min read
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </RevealOnScroll>

          {gridPosts.length > 0 && (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridPosts.map((post, i) => (
                <RevealOnScroll key={post.id} delay={0.05 + i * 0.05}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="flex h-full flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none"
                  >
                    <CategoryThumbnail category={post.category} className="h-36" />
                    <div className="flex flex-1 flex-col p-5">
                      <CategoryBadge category={post.category} className="w-fit" />
                      <h3 className="mt-3 line-clamp-2 font-semibold">{post.title}</h3>
                      <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {post.publishedAt ? formatDate(post.publishedAt) : ""}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {post.readMinutes} min
                        </span>
                      </div>
                    </div>
                  </Link>
                </RevealOnScroll>
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-20 rounded-2xl border bg-muted/40 px-6 py-12 text-center">
        <h2 className="text-2xl font-bold tracking-tight">Get one study tip a week</h2>
        <p className="mt-2 text-muted-foreground">Exam strategies and updates, no spam</p>
        <div className="mt-6">
          <NewsletterForm />
        </div>
      </div>
    </div>
  );
}
