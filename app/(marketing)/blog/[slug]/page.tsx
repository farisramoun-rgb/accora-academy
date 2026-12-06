import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Calendar, Clock, ArrowRight, ArrowLeft } from "lucide-react";
import { getPublishedPostBySlug, getRelatedPosts, getPostNeighbors } from "@/services/blog.service";
import { CategoryBadge, CategoryThumbnail } from "@/components/blog/category";
import { AuthorAvatar } from "@/components/blog/author-avatar";
import type { BlogCategory } from "@prisma/client";

const UPDATED_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

const CERT_LINKS: Record<BlogCategory, string> = {
  CPA: "/certifications/cpa",
  CMA: "/certifications/cma",
  ACCA: "/certifications/acca",
  STUDY_TIPS: "/certifications",
  CAREER: "/certifications",
};

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) return { title: "Post not found | Accora Academy" };

  return {
    title: `${post.title} | Accora Academy`,
    description: post.excerpt,
    alternates: { types: { "application/rss+xml": [{ url: "/rss.xml", title: "The Accora blog (RSS)" }] } },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.authorName],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) notFound();

  const [related, { prev, next }] = await Promise.all([
    getRelatedPosts(post.category, post.id),
    getPostNeighbors(post),
  ]);
  // Same-category posts come first; if the rail spans categories, the section is a
  // "More from the blog" rail rather than strictly related reading.
  const relatedIsBackfilled = related.some((r) => r.category !== post.category);
  const showUpdated =
    post.publishedAt && post.updatedAt.getTime() - post.publishedAt.getTime() > UPDATED_THRESHOLD_MS;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Organization", name: post.authorName },
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/blog" className="hover:text-foreground hover:underline">
          Blog
        </Link>
      </nav>

      <CategoryBadge category={post.category} className="mt-4" />
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{post.title}</h1>

      <div className="mt-6 flex items-center gap-3">
        <AuthorAvatar name={post.authorName} />
        <div className="text-sm">
          <p className="font-medium">{post.authorName}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {post.publishedAt ? formatDate(post.publishedAt) : ""}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {post.readMinutes} min read
            </span>
            {showUpdated && <span>Updated {formatDate(post.updatedAt)}</span>}
          </div>
        </div>
      </div>

      <div className="prose prose-neutral dark:prose-invert mt-10 max-w-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
      </div>

      <Link
        href={CERT_LINKS[post.category]}
        className="mt-12 flex items-center justify-between gap-4 rounded-2xl border bg-muted/40 p-6 transition-colors hover:bg-muted/60 motion-reduce:transition-none"
      >
        <div>
          <p className="font-semibold">Ready to start studying?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {post.category === "STUDY_TIPS" || post.category === "CAREER"
              ? "Explore the certifications we cover."
              : `See what the ${post.category} curriculum covers.`}
          </p>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      </Link>

      {(prev || next) && (
        <nav aria-label="Post navigation" className="mt-10 grid gap-4 sm:grid-cols-2">
          {prev ? (
            <Link
              href={`/blog/${prev.slug}`}
              className="group rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 motion-reduce:transition-none"
            >
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Older post
              </p>
              <p className="mt-1 line-clamp-2 font-medium group-hover:text-primary">{prev.title}</p>
            </Link>
          ) : (
            <div />
          )}
          {next ? (
            <Link
              href={`/blog/${next.slug}`}
              className="group rounded-2xl border bg-card p-4 text-right transition-colors hover:border-primary/40 motion-reduce:transition-none"
            >
              <p className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                Newer post
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </p>
              <p className="mt-1 line-clamp-2 font-medium group-hover:text-primary">{next.title}</p>
            </Link>
          ) : (
            <div />
          )}
        </nav>
      )}

      {related.length > 0 && (
        <div className="mt-16">
          <h2 className="text-xl font-semibold">
            {relatedIsBackfilled ? "More from the blog" : "Related posts"}
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/blog/${r.slug}`}
                className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none"
              >
                <CategoryThumbnail category={r.category} className="h-28" iconClassName="h-8 w-8" />
                <div className="p-4">
                  <h3 className="line-clamp-2 text-sm font-semibold">{r.title}</h3>
                  <p className="mt-2 text-xs text-muted-foreground">{r.readMinutes} min read</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
