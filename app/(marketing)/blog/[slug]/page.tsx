import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Calendar, Clock, ArrowRight, ArrowLeft } from "lucide-react";
import { getPublishedPostBySlug, getRelatedPosts, getPostNeighbors } from "@/services/blog.service";
import { CategoryBadge, CategoryThumbnail } from "@/components/blog/category";
import { AuthorAvatar } from "@/components/blog/author-avatar";
import { Breadcrumb } from "@/components/shared/breadcrumb";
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

  const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";
  const coverImage = `${SITE_URL}/images/blog/${slug}.svg`;
  const categoryLabel = post.category
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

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
      url: `${SITE_URL}/blog/${slug}`,
      siteName: "Accora Academy",
      images: [
        {
          url: coverImage,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    } as Metadata["openGraph"],
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [coverImage],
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

  const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";
  const coverImage = `${SITE_URL}/images/blog/${post.slug}.svg`;
  const categoryLabel = post.category
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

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
    author: {
      "@type": "Person",
      name: post.authorName,
      url: `${SITE_URL}/about`,
      sameAs: [],
    },
    publisher: {
      "@type": "Organization",
      name: "Accora Academy",
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/blog/${slug}`,
    },
    image: coverImage,
    articleSection: categoryLabel,
    keywords: [post.category, categoryLabel, "accounting", "exam prep", "CPA", "CMA"],
  };

  const authorBio = {
    name: post.authorName,
    title: "Accounting Education Lead",
    bio:
      "Accora Academy's accounting education team creates curriculum-grounded study content for CPA and CMA exam candidates. All articles are reviewed against current exam standards before publication.",
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: categoryLabel, href: `/blog?category=${post.category}` },
          { label: post.title, href: `/blog/${post.slug}` },
        ]}
      />

      <CategoryBadge category={post.category} className="mt-4" />
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{post.title}</h1>

      <div className="mt-6 flex items-center gap-3">
        <AuthorAvatar name={post.authorName} />
        <div className="text-sm">
          <p className="font-medium">{post.authorName}</p>
          <p className="text-xs text-muted-foreground">{authorBio.title}</p>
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

      <div className="mt-8 p-4 rounded-xl border bg-muted/50">
        <p className="text-sm text-muted-foreground">{authorBio.bio}</p>
      </div>

      {coverImage && (
        <figure className="mt-10 rounded-2xl border bg-muted/10 p-4 shadow-sm overflow-hidden">
          <img
            src={coverImage}
            alt={post.title}
            className="w-full h-auto rounded-xl block max-w-[1200px] mx-auto"
            width={1200}
            height={630}
            loading="eager"
          />
          <figcaption className="mt-2 text-[11px] text-muted-foreground text-center">
            Accora Academy — {categoryLabel}
          </figcaption>
        </figure>
      )}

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
