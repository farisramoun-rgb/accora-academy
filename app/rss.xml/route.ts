import { listPublishedPosts } from "@/services/blog.service";

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RSS 2.0 feed of published posts â€” plain text excerpts only (no CDATA, no HTML). Post URLs
 *  come from the DB slugs, so the feed can never list a post the site doesn't serve. */
export async function GET() {
  const posts = await listPublishedPosts();

  const items = posts
    .map(
      (p) =>
        `    <item>\n` +
        `      <title>${xmlEscape(p.title)}</title>\n` +
        `      <link>${SITE_URL}/blog/${p.slug}</link>\n` +
        `      <guid>${SITE_URL}/blog/${p.slug}</guid>\n` +
        `      <description>${xmlEscape(p.excerpt)}</description>\n` +
        `      <dc:creator>${xmlEscape(p.authorName)}</dc:creator>\n` +
        `      <pubDate>${(p.publishedAt ?? p.createdAt).toUTCString()}</pubDate>\n` +
        `    </item>`,
    )
    .join("\n");

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">\n` +
    `  <channel>\n` +
    `    <title>The Accora blog</title>\n` +
    `    <link>${SITE_URL}/blog</link>\n` +
    `    <description>Study strategies, exam breakdowns, and certification guides.</description>\n` +
    `    <language>en</language>\n` +
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>\n` +
    `${items}\n` +
    `  </channel>\n` +
    `</rss>\n`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
