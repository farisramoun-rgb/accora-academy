import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/support/", "/settings/", "/home", "/study/", "/exams/", "/progress", "/notifications", "/onboarding"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
