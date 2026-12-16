import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";
import { listPublishedPosts } from "@/services/blog.service";

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";

const STATIC_ROUTES = ["", "/features", "/pricing", "/certifications", "/about", "/contact", "/blog"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [certifications, posts] = await Promise.all([
    prisma.certification.findMany({ where: visibleCertificationWhere, select: { slug: true, updatedAt: true } }),
    listPublishedPosts(),
  ]);

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));

  const certEntries: MetadataRoute.Sitemap = certifications.map((c) => ({
    url: `${SITE_URL}/certifications/${c.slug}`,
    lastModified: c.updatedAt,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const postEntries: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticEntries, ...certEntries, ...postEntries];
}
