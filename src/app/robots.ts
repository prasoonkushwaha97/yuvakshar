import { MetadataRoute } from "next";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/workspace/",
          "/api/",
          "/settings/",
          "/bookmarks",
          "/login",
          "/unauthorized",
          "/hindi-test",
        ],
      },
    ],
    sitemap: [
      `${CANONICAL_SITE_URL}/sitemap.xml`,
      `${CANONICAL_SITE_URL}/news-sitemap.xml`,
    ],
    host: CANONICAL_SITE_URL,
  };
}
