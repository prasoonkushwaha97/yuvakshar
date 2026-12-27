"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";

export type AnalyticsRange = "7d" | "30d" | "90d" | "all";

export interface AnalyticsCenterPayload {
  range: AnalyticsRange;
  roleSlug: "founder" | "admin" | "editor";
  totals: {
    publishedArticles: number;
    totalArticleViews: number;
    totalArticleLikes: number;
    registeredUsers: number | null;
    analyticsEventsCount: number;
    magazineEventsCount: number;
    magazineUniqueSessions: number;
    chaupalPostsCount: number;
    openReportsCount: number | null;
    contactMessagesCount: number | null;
  };
  firstEventAt: string | null;
  categoryPerformance: Array<{ name: string; articles: number; views: number; likes: number }>;
  authorProductivity: Array<{ name: string; published: number; drafts: number; views: number }>;
  publishingFrequency: Array<{ label: string; count: number }>;
  topArticles: Array<{ id: string; title: string; category: string; views: number; likes: number }>;
}

function getSinceIso(range: AnalyticsRange): string | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export async function getAnalyticsCenterData(
  range: AnalyticsRange = "30d"
): Promise<AnalyticsCenterPayload> {
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Unauthorized");
  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);
  const isFounder = await hasAnyRole(["founder"]);
  const roleSlug: AnalyticsCenterPayload["roleSlug"] = isFounder
    ? "founder"
    : isAdminOrFounder
      ? "admin"
      : "editor";

  const sinceIso = getSinceIso(range);

  let artQuery = supabaseAdmin
    .from("articles")
    .select("id, title, status, views, likes, category_id, author_id, created_at, categories(name), profiles!articles_author_id_fkey(name, username)")
    .limit(500);
  if (sinceIso) artQuery = artQuery.gte("created_at", sinceIso);

  let magEvQuery = supabaseAdmin
    .from("magazine_analytics_events")
    .select("id, session_hash, created_at", { count: "exact" })
    .limit(1000);
  if (sinceIso) magEvQuery = magEvQuery.gte("created_at", sinceIso);

  let siteEvQuery = supabaseAdmin
    .from("analytics_events")
    .select("id, created_at", { count: "exact", head: true });
  if (sinceIso) siteEvQuery = siteEvQuery.gte("created_at", sinceIso);

  const [
    artRes,
    magEvRes,
    siteEvRes,
    postsRes,
    usersRes,
    reportsRes,
    msgRes,
  ] = await Promise.all([
    artQuery,
    magEvQuery,
    siteEvQuery,
    supabaseAdmin.from("chaupal_posts").select("id", { count: "exact", head: true }),
    isAdminOrFounder
      ? supabaseAdmin.from("profiles").select("id", { count: "exact", head: true })
      : Promise.resolve({ count: null }),
    isAdminOrFounder
      ? supabaseAdmin.from("moderation_reports").select("id", { count: "exact", head: true }).eq("status", "pending")
      : Promise.resolve({ count: null }),
    isAdminOrFounder
      ? supabaseAdmin
          .from("contact_messages")
          .select("id", { count: "exact", head: true })
          .not("category", "like", "chaupal:%")
      : Promise.resolve({ count: null }),
  ]);

  const rows = (artRes.data || []) as Array<Record<string, unknown>>;
  let publishedArticles = 0;
  let totalArticleViews = 0;
  let totalArticleLikes = 0;

  const catMap = new Map<string, { name: string; articles: number; views: number; likes: number }>();
  const authMap = new Map<string, { name: string; published: number; drafts: number; views: number }>();
  const freqMap = new Map<string, number>();

  for (const row of rows) {
    const status = String(row.status || "Draft");
    const views = Number(row.views || 0);
    const likes = Number(row.likes || 0);
    const catObj = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const catName =
      catObj && typeof catObj === "object" && "name" in catObj
        ? String((catObj as { name?: string }).name || "Uncategorized")
        : "Uncategorized";
    const profObj = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const authorName =
      profObj && typeof profObj === "object" && "name" in profObj
        ? String((profObj as { name?: string; username?: string }).name || (profObj as { username?: string }).username || "Unknown")
        : "Unknown";

    if (status === "Published") {
      publishedArticles += 1;
      totalArticleViews += views;
      totalArticleLikes += likes;
      const monthKey = String(row.created_at || "").slice(0, 7) || "unknown";
      freqMap.set(monthKey, (freqMap.get(monthKey) || 0) + 1);
    }

    const cat = catMap.get(catName) || { name: catName, articles: 0, views: 0, likes: 0 };
    if (status === "Published") {
      cat.articles += 1;
      cat.views += views;
      cat.likes += likes;
    }
    catMap.set(catName, cat);

    const auth = authMap.get(authorName) || { name: authorName, published: 0, drafts: 0, views: 0 };
    if (status === "Published") {
      auth.published += 1;
      auth.views += views;
    } else if (status === "Draft") {
      auth.drafts += 1;
    }
    authMap.set(authorName, auth);
  }

  const magRows = (magEvRes.data || []) as Array<{ session_hash?: string | null; created_at?: string | null }>;
  const uniqueMagSessions = new Set(magRows.map((r) => r.session_hash).filter(Boolean)).size;
  const earliestMag = magRows
    .map((r) => r.created_at)
    .filter((d): d is string => Boolean(d))
    .sort()[0] || null;

  const topArticles = rows
    .filter((r) => String(r.status || "") === "Published")
    .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
    .slice(0, 10)
    .map((r) => {
      const catObj = Array.isArray(r.categories) ? r.categories[0] : r.categories;
      return {
        id: String(r.id),
        title: String(r.title || "Untitled"),
        category:
          catObj && typeof catObj === "object" && "name" in catObj
            ? String((catObj as { name?: string }).name || "—")
            : "—",
        views: Number(r.views || 0),
        likes: Number(r.likes || 0),
      };
    });

  return {
    range,
    roleSlug,
    totals: {
      publishedArticles,
      totalArticleViews,
      totalArticleLikes,
      registeredUsers: usersRes.count ?? null,
      analyticsEventsCount: siteEvRes.count ?? 0,
      magazineEventsCount: magEvRes.count ?? magRows.length,
      magazineUniqueSessions: uniqueMagSessions,
      chaupalPostsCount: postsRes.count ?? 0,
      openReportsCount: reportsRes.count ?? null,
      contactMessagesCount: msgRes.count ?? null,
    },
    firstEventAt: earliestMag,
    categoryPerformance: Array.from(catMap.values())
      .filter((c) => c.articles > 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, 10),
    authorProductivity: Array.from(authMap.values())
      .filter((a) => a.published > 0 || a.drafts > 0)
      .sort((a, b) => b.published - a.published)
      .slice(0, 10),
    publishingFrequency: Array.from(freqMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([label, count]) => ({ label, count })),
    topArticles,
  };
}
