"use server";

import { hasAnyRole } from "@/lib/rbacService";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  computeOptimizationTotals,
  type StorageBucketAuditSummary,
} from "@/lib/media/mediaOptimizer";

export interface PerformanceCentreSnapshot {
  capturedAt: string;
  storageBuckets: StorageBucketAuditSummary[];
  storageTotals: ReturnType<typeof computeOptimizationTotals>;
  inventory: {
    publishedArticles: number;
    editorialPicks: number;
    publishedMagazines: number;
    profiles: number;
    activeAds: number;
    creativeLibraryCount: number;
  };
  baseline: {
    source: string;
    capturedNote: string;
    desktop: { performance: number; accessibility: number; bestPractices: number; seo: number; lcpSec: number; payloadMiB: number };
    mobile: { performance: number; accessibility: number; bestPractices: number; seo: number; lcpSec: number; tbtMs: number; cls: number; payloadMiB: number };
  };
  fieldDataStatus: "unavailable";
}

export async function getPerformanceCentreSnapshot(): Promise<PerformanceCentreSnapshot> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized");
  }

  const [
    articlesRes,
    picksRes,
    magazinesRes,
    profilesRes,
    adConfigRes,
    creativesRes,
  ] = await Promise.all([
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("status", "Published"),
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("status", "Published").eq("is_editor_pick", true),
    supabaseAdmin.from("magazine_issues").select("id", { count: "exact", head: true }).in("status", ["published", "Published"]),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("site_settings").select("value").eq("key", "ad_center_config").maybeSingle(),
    supabaseAdmin.from("site_settings").select("value").eq("key", "ad_manager_creatives").maybeSingle(),
  ]);

  // Real storage bucket summary via supabaseAdmin storage API (non-destructive, read-only)
  const bucketNames = ["articles", "yuvakshar-media", "avatars", "magazine-published", "magazine-private", "chaupal-media"];
  const storageBuckets: StorageBucketAuditSummary[] = await Promise.all(
    bucketNames.map(async (bucketId) => {
      try {
        const { data } = await supabaseAdmin.storage.from(bucketId).list("", { limit: 100 });
        let objectCount = 0;
        let totalBytes = 0;
        let maxBytes = 0;
        let over200Kb = 0;
        for (const item of data || []) {
          const size = Number((item.metadata as Record<string, unknown> | null)?.size || 0);
          if (!item.id) continue; // skip folder placeholder
          objectCount++;
          totalBytes += size;
          if (size > maxBytes) maxBytes = size;
          if (size > 204800) over200Kb++;
        }
        return { bucketId, objectCount, totalBytes, maxBytes, over200Kb };
      } catch {
        return { bucketId, objectCount: 0, totalBytes: 0, maxBytes: 0, over200Kb: 0 };
      }
    })
  );

  const adVal = (adConfigRes.data?.value || {}) as { campaigns?: Array<{ status?: string }> };
  const activeAds = Array.isArray(adVal.campaigns)
    ? adVal.campaigns.filter((c) => c.status === "active").length
    : 0;
  const creativeLibraryCount = Array.isArray(creativesRes.data?.value)
    ? creativesRes.data.value.length
    : 0;

  return {
    capturedAt: new Date().toISOString(),
    storageBuckets: storageBuckets.sort((a, b) => b.totalBytes - a.totalBytes),
    storageTotals: computeOptimizationTotals(storageBuckets),
    inventory: {
      publishedArticles: articlesRes.count || 0,
      editorialPicks: picksRes.count || 0,
      publishedMagazines: magazinesRes.count || 0,
      profiles: profilesRes.count || 0,
      activeAds,
      creativeLibraryCount,
    },
    baseline: {
      source: "Google PageSpeed Insights (historical laboratory baseline)",
      capturedNote: "Laboratory reference provided by owner; real-user CrUX field data not yet connected.",
      desktop: { performance: 87, accessibility: 91, bestPractices: 96, seo: 100, lcpSec: 2.3, payloadMiB: 13.38 },
      mobile: { performance: 73, accessibility: 91, bestPractices: 96, seo: 100, lcpSec: 12.2, tbtMs: 20, cls: 0, payloadMiB: 8.13 },
    },
    fieldDataStatus: "unavailable",
  };
}
