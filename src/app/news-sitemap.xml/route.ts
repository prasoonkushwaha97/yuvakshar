import { CANONICAL_SITE_URL, escapeHtml } from "@/lib/security/safe";
import { getSitemapData } from "@/lib/queries/publicContent";

export const revalidate = 600;

export async function GET() {
  const { articles } = await getSitemapData();
  const cutoffMs = Date.now() - 48 * 60 * 60 * 1000;

  // Google News sitemap includes articles published within the last 48 hours
  const recentNews = articles
    .filter((a) => {
      if (!a.slug || !a.title) return false;
      const pubDate = a.created_at ? new Date(a.created_at).getTime() : 0;
      return pubDate >= cutoffMs;
    })
    .slice(0, 1000);

  const itemsXml = recentNews
    .map((a) => {
      const url = `${CANONICAL_SITE_URL}/articles/${encodeURIComponent(a.slug)}`;
      const pubIso = new Date(a.created_at).toISOString();
      const title = escapeHtml(a.title);
      return `  <url>
    <loc>${escapeHtml(url)}</loc>
    <news:news>
      <news:publication>
        <news:name>युवाक्षर</news:name>
        <news:language>hi</news:language>
      </news:publication>
      <news:publication_date>${pubIso}</news:publication_date>
      <news:title>${title}</news:title>
    </news:news>
  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${itemsXml}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=600, s-maxage=600, stale-while-revalidate=1800",
    },
  });
}
