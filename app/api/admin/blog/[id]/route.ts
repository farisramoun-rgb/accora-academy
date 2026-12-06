import { NextRequest, NextResponse } from "next/server";
import { requireContentEditorSession } from "@/lib/auth";
import { updatePost, deletePost, getPostById } from "@/services/blog.service";
import { logAudit } from "@/lib/audit-log";
import type { BlogCategory } from "@prisma/client";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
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

  try {
    const post = await updatePost(id, {
      slug: body.slug?.trim(),
      title: body.title?.trim(),
      excerpt: body.excerpt?.trim(),
      content: body.content,
      category: body.category,
      authorName: body.authorName,
      published: body.published,
      featured: body.featured,
    });

    const action =
      body.featured !== undefined
        ? "BLOG_POST_FEATURE"
        : body.published !== undefined
          ? body.published
            ? "BLOG_POST_PUBLISH"
            : "BLOG_POST_UNPUBLISH"
          : "BLOG_POST_UPDATE";

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action,
      targetLabel: post.title,
    });

    return NextResponse.json({ data: post });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update post";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireContentEditorSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    const post = await getPostById(id);
    await deletePost(id);
    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "BLOG_POST_DELETE",
      targetLabel: post?.title ?? id,
    });
    return NextResponse.json({ data: { id } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete post";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
