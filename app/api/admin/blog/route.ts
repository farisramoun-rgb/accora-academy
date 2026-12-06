import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { listAllPosts, createPost } from "@/services/blog.service";
import { logAudit } from "@/lib/audit-log";
import type { BlogCategory } from "@prisma/client";

export async function GET() {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const posts = await listAllPosts();
  return NextResponse.json({ data: posts });
}

export async function POST(request: NextRequest) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    slug?: string;
    title?: string;
    excerpt?: string;
    content?: string;
    category?: BlogCategory;
    authorName?: string;
    published?: boolean;
    featured?: boolean;
  };

  if (!body.slug?.trim() || !body.title?.trim() || !body.excerpt?.trim() || !body.content?.trim() || !body.category) {
    return NextResponse.json(
      { error: "Slug, title, excerpt, content, and category are required" },
      { status: 400 }
    );
  }

  try {
    const post = await createPost({
      slug: body.slug.trim(),
      title: body.title.trim(),
      excerpt: body.excerpt.trim(),
      content: body.content,
      category: body.category,
      authorName: body.authorName,
      published: body.published,
      featured: body.featured,
    });

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "BLOG_POST_CREATE",
      targetLabel: post.title,
      metadata: { published: post.published, featured: post.featured },
    });

    return NextResponse.json({ data: post }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create post";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
