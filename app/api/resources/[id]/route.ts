import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join, normalize, extname } from "node:path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessBook, canAccessTopic } from "@/services/entitlement.service";

const MIME: Record<string, string> = {
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Serves attachment files (never web-accessible by direct URL). Access mirrors the
 * study pages: the caller must be signed in and entitled to the attachment's topic
 * (or its chapter's book) on their plan.
 *
 * Storage: on Cloudflare the objects live in the R2 `RESOURCES` binding keyed by the
 * same relative path (`cma-part-1/<slug>.docx`); in local dev they are read from
 * `private-resources/` on disk.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const attachment = await prisma.attachment.findUnique({ where: { id } });
  if (!attachment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let allowed = false;
  if (attachment.topicId) {
    allowed = await canAccessTopic(session.user.id, attachment.topicId);
  } else if (attachment.chapterId) {
    const chapter = await prisma.chapter.findUnique({
      where: { id: attachment.chapterId },
      select: { bookId: true },
    });
    allowed = chapter ? await canAccessBook(session.user.id, chapter.bookId) : false;
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Your plan doesn't include this resource. Upgrade for full access." },
      { status: 403 },
    );
  }

  const filename = attachment.url.split("/").pop() ?? "download";
  const contentType = MIME[extname(attachment.url).toLowerCase()] ?? "application/octet-stream";
  const respond = (data: Uint8Array<ArrayBuffer>) =>
    new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });

  // Cloudflare deployment: stream from R2 when the binding is present.
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const resources = (
      env as {
        RESOURCES?: {
          get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
        };
      }
    ).RESOURCES;
    const object = await resources?.get(attachment.url);
    if (object) return respond(new Uint8Array(await object.arrayBuffer()));
  } catch {
    // Not running on Cloudflare — fall through to local disk.
  }

  const root = join(process.cwd(), "private-resources");
  const filePath = normalize(join(root, attachment.url));
  if (!filePath.startsWith(root)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    return respond(new Uint8Array(await readFile(filePath)));
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
