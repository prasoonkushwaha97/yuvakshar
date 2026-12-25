import "server-only";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { analyticsService } from "./analyticsService";
import { ArticleStatus } from "@/types/content";

export interface ArticleAnalytics {
  total: number;
  drafts: number;
  submitted: number;
  revisions: number;
  published: number;
  rejected: number;
  archived: number;

  totalArticles: number;
  totalPublished: number;
  totalViews: number;
  averageReadingTime: number | null;
  recentlyUpdated: any[];
  mostViewed: any[];
}

export const contentAnalyticsService = {
  async getArticleAnalytics(): Promise<ArticleAnalytics> {
    const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isStaff) {
      throw new Error("Unauthorized");
    }

    const supabase = await createClient();
    const countStatus = async (status: string) => {
      const { count } = await supabase
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      return count || 0;
    };

    const [
      totalArticles,
      totalViews,
      drafts,
      submitted,
      revisions,
      published,
      rejected,
      archived,
      recentlyUpdatedRes,
      mostViewedRes,
    ] = await Promise.all([
      analyticsService.getTableCounts("articles"),
      analyticsService.getSum("articles", "views"),
      countStatus(ArticleStatus.Draft),
      countStatus(ArticleStatus.Submitted),
      countStatus(ArticleStatus.RevisionRequested),
      countStatus(ArticleStatus.Published),
      countStatus(ArticleStatus.Rejected),
      countStatus(ArticleStatus.Archived),
      supabase
        .from("articles")
        .select("id, title, updated_at, status")
        .order("updated_at", { ascending: false })
        .limit(5),
      supabase
        .from("articles")
        .select("id, title, views, status")
        .order("views", { ascending: false })
        .limit(5),
    ]);

    return {
      total: totalArticles,
      drafts,
      submitted,
      revisions,
      published,
      rejected,
      archived,
      totalArticles,
      totalPublished: published,
      totalViews,
      averageReadingTime: null,
      recentlyUpdated: (recentlyUpdatedRes.data || []).map((a) => ({ ...a, title_hi: a.title })),
      mostViewed: (mostViewedRes.data || []).map((a) => ({ ...a, title_hi: a.title })),
    };
  },

  async getCategoryUsage(): Promise<Record<string, number>> {
    const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
    if (!isStaff) throw new Error("Unauthorized");

    const supabase = await createClient();
    const { data } = await supabase.from("articles").select("category_id").eq("status", ArticleStatus.Published);
    const usage: Record<string, number> = {};
    for (const row of data || []) {
      if (row.category_id) usage[row.category_id] = (usage[row.category_id] || 0) + 1;
    }
    return usage;
  },
};
