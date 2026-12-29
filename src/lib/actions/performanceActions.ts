"use server";

import { revalidatePath } from "next/cache";
import { hasAnyRole } from "@/lib/rbacService";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  computeOptimizationTotals,
  type StorageBucketAuditSummary,
} from "@/lib/media/mediaOptimizer";

export interface LighthouseDeviceMetrics {
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  fcpSec?: number;
  lcpSec: number;
  tbtMs?: number;
  cls?: number;
  ttfbMs?: number;
  payloadMiB: number;
  imageSavingsMiB?: number;
}

export interface LighthouseReportEntry {
  id: string;
  label: string;
  source: "fresh_lab" | "historical_psi" | "imported_lh";
  capturedAt: string;
  desktop: LighthouseDeviceMetrics;
  mobile: LighthouseDeviceMetrics;
  accessibilityFindings: string[];
  notes?: string;
}

export interface MediaOptimizationStats {
  optimizedAssetCount: number;
  totalOriginalBytes: number;
  totalOptimizedBytes: number;
  totalSavedBytes: number;
  averageSavingsPercent: number;
}

export interface LegacyAdMismatch {
  slotId: string;
  requiredSpec: string;
  currentServed: string;
  recommendation: string;
}

export interface PerformanceCentreSnapshot {
  capturedAt: string;
  storageBuckets: StorageBucketAuditSummary[];
  storageTotals: ReturnType<typeof computeOptimizationTotals>;
  optimizationStats: MediaOptimizationStats;
  inventory: {
    publishedArticles: number;
    editorialPicks: number;
    publishedMagazines: number;
    profiles: number;
    activeAds: number;
    creativeLibraryCount: number;
  };
  lighthouseHistory: LighthouseReportEntry[];
  regressionWarning: string | null;
  legacyAdMismatches: LegacyAdMismatch[];
  fieldDataStatus: "unavailable";
}

const DEFAULT_LIGHTHOUSE_HISTORY: LighthouseReportEntry[] = [
  {
    id: "lh-median-post-pr73",
    label: "सत्यापित 3-रन मीडियन (PR #73 के बाद)",
    source: "fresh_lab",
    capturedAt: "2026-12-29T22:35:00.000Z",
    desktop: {
      performance: 86,
      accessibility: 96,
      bestPractices: 100,
      seo: 100,
      fcpSec: 0.4,
      lcpSec: 2.61,
      tbtMs: 0,
      cls: 0,
      ttfbMs: 20,
      payloadMiB: 13.32,
      imageSavingsMiB: 12.02,
    },
    mobile: {
      performance: 73,
      accessibility: 96,
      bestPractices: 100,
      seo: 100,
      fcpSec: 1.3,
      lcpSec: 13.39,
      tbtMs: 154,
      cls: 0,
      ttfbMs: 20,
      payloadMiB: 8.08,
      imageSavingsMiB: 6.67,
    },
    accessibilityFindings: [
      "color-contrast: 0 items (desktop & mobile resolved).",
      "heading-order: 0 items (desktop & mobile resolved).",
      "target-size: 1 item (Hero slider dot 20×24px → fixed to 24×24px in PR #74).",
    ],
    notes: "Median of 3 comparable Lighthouse CLI runs against https://www.yuvakshar.tech/ after PR #73.",
  },
  {
    id: "lh-fresh-2026-12-29",
    label: "ताज़ा Lighthouse बेसलाइन (Phase II)",
    source: "fresh_lab",
    capturedAt: "2026-12-29T21:38:39.051Z",
    desktop: {
      performance: 83,
      accessibility: 91,
      bestPractices: 100,
      seo: 100,
      fcpSec: 0.4,
      lcpSec: 3.1,
      tbtMs: 7,
      cls: 0,
      ttfbMs: 20,
      payloadMiB: 13.32,
      imageSavingsMiB: 12.02,
    },
    mobile: {
      performance: 73,
      accessibility: 91,
      bestPractices: 100,
      seo: 100,
      fcpSec: 1.3,
      lcpSec: 13.2,
      tbtMs: 133,
      cls: 0,
      ttfbMs: 20,
      payloadMiB: 8.08,
      imageSavingsMiB: 6.67,
    },
    accessibilityFindings: [
      "color-contrast: 23 items (desktop) / 13 items (mobile).",
      "heading-order: 1 item (h4 without preceding h3).",
    ],
    notes: "Live production Lighthouse CLI run (https://www.yuvakshar.tech/) after PR #68.",
  },
  {
    id: "psi-historical-ref",
    label: "ऐतिहासिक Google PSI संदर्भ",
    source: "historical_psi",
    capturedAt: "2026-12-29T00:00:00.000Z",
    desktop: {
      performance: 87,
      accessibility: 91,
      bestPractices: 96,
      seo: 100,
      lcpSec: 2.3,
      payloadMiB: 13.38,
    },
    mobile: {
      performance: 73,
      accessibility: 91,
      bestPractices: 96,
      seo: 100,
      lcpSec: 12.2,
      tbtMs: 20,
      cls: 0,
      payloadMiB: 8.13,
    },
    accessibilityFindings: [
      "color-contrast & heading-order flagged in historical PSI snapshot.",
    ],
    notes: "Reference baseline provided by owner; real-user CrUX field data not yet connected.",
  },
];

const LEGACY_AD_MISMATCHES: LegacyAdMismatch[] = [
  {
    slotId: "AD02",
    requiredSpec: "970 × 90 px (Leaderboard)",
    currentServed: "444 × 250 px (16:9 legacy .jpg)",
    recommendation: "Replace via Advertising Centre Creative Library with an exact 970×90 creative (do not auto-resize).",
  },
  {
    slotId: "AD04",
    requiredSpec: "970 × 90 px (Leaderboard)",
    currentServed: "444 × 250 px (16:9 legacy .jpg)",
    recommendation: "Replace via Advertising Centre Creative Library with an exact 970×90 creative (do not auto-resize).",
  },
];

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
    lhHistoryRes,
    mediaMetaRes,
  ] = await Promise.all([
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("status", "Published"),
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("status", "Published").eq("is_editor_pick", true),
    supabaseAdmin.from("magazine_issues").select("id", { count: "exact", head: true }).in("status", ["published", "Published"]),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("site_settings").select("value").eq("key", "ad_center_config").maybeSingle(),
    supabaseAdmin.from("site_settings").select("value").eq("key", "ad_manager_creatives").maybeSingle(),
    supabaseAdmin.from("site_settings").select("value").eq("key", "performance_lighthouse_reports").maybeSingle(),
    supabaseAdmin.from("media_assets").select("metadata").order("created_at", { ascending: false }).limit(500),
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
          if (!item.id) continue;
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

  // Aggregate real Sharp optimization stats from media_assets.metadata.optimization
  let optimizedAssetCount = 0;
  let totalOriginalBytes = 0;
  let totalOptimizedBytes = 0;
  for (const row of mediaMetaRes.data || []) {
    const meta = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
    const opt = (meta.optimization && typeof meta.optimization === "object" ? meta.optimization : null) as Record<string, unknown> | null;
    if (!opt || opt.bypassed === true) continue;
    const orig = Number(opt.original_bytes || 0);
    const out = Number(opt.optimized_bytes || 0);
    if (orig > 0 && out > 0) {
      optimizedAssetCount += 1;
      totalOriginalBytes += orig;
      totalOptimizedBytes += out;
    }
  }
  const totalSavedBytes = Math.max(0, totalOriginalBytes - totalOptimizedBytes);
  const averageSavingsPercent =
    totalOriginalBytes > 0 ? Math.round((totalSavedBytes / totalOriginalBytes) * 100) : 0;

  const adVal = (adConfigRes.data?.value || {}) as { campaigns?: Array<{ status?: string }> };
  const activeAds = Array.isArray(adVal.campaigns)
    ? adVal.campaigns.filter((c) => c.status === "active").length
    : 0;
  const creativeLibraryCount = Array.isArray(creativesRes.data?.value)
    ? creativesRes.data.value.length
    : 0;

  const storedHistory = Array.isArray(lhHistoryRes.data?.value)
    ? (lhHistoryRes.data.value as LighthouseReportEntry[])
    : [];
  const lighthouseHistory = storedHistory.length > 0 ? storedHistory : DEFAULT_LIGHTHOUSE_HISTORY;

  // Regression detection: compare newest report against previous report if 2+ exist
  let regressionWarning: string | null = null;
  if (lighthouseHistory.length >= 2) {
    const latest = lighthouseHistory[0];
    const prev = lighthouseHistory[1];
    const mobDrop = prev.mobile.performance - latest.mobile.performance;
    const deskDrop = prev.desktop.performance - latest.desktop.performance;
    if (mobDrop >= 5 || deskDrop >= 5) {
      regressionWarning = `स्कोर में गिरावट दर्ज की गई: Desktop (${prev.desktop.performance} → ${latest.desktop.performance}), Mobile (${prev.mobile.performance} → ${latest.mobile.performance}).`;
    }
  }

  return {
    capturedAt: new Date().toISOString(),
    storageBuckets: storageBuckets.sort((a, b) => b.totalBytes - a.totalBytes),
    storageTotals: computeOptimizationTotals(storageBuckets),
    optimizationStats: {
      optimizedAssetCount,
      totalOriginalBytes,
      totalOptimizedBytes,
      totalSavedBytes,
      averageSavingsPercent,
    },
    inventory: {
      publishedArticles: articlesRes.count || 0,
      editorialPicks: picksRes.count || 0,
      publishedMagazines: magazinesRes.count || 0,
      profiles: profilesRes.count || 0,
      activeAds,
      creativeLibraryCount,
    },
    lighthouseHistory,
    regressionWarning,
    legacyAdMismatches: LEGACY_AD_MISMATCHES,
    fieldDataStatus: "unavailable",
  };
}

/**
 * Founder/Admin action to record a new verified Lighthouse report entry in site_settings.
 * Zero DB migration required.
 */
export async function saveLighthouseReportEntry(
  entry: Omit<LighthouseReportEntry, "id" | "source">
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    return { success: false, error: "Unauthorized" };
  }

  const { data: existing } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", "performance_lighthouse_reports")
    .maybeSingle();

  const currentList = Array.isArray(existing?.value)
    ? (existing.value as LighthouseReportEntry[])
    : [...DEFAULT_LIGHTHOUSE_HISTORY];

  const newEntry: LighthouseReportEntry = {
    id: `lh-import-${Date.now()}`,
    source: "imported_lh",
    label: String(entry.label || "Imported Lighthouse Report").slice(0, 120),
    capturedAt: entry.capturedAt || new Date().toISOString(),
    desktop: entry.desktop,
    mobile: entry.mobile,
    accessibilityFindings: Array.isArray(entry.accessibilityFindings)
      ? entry.accessibilityFindings.slice(0, 20).map((s) => String(s).slice(0, 300))
      : [],
    notes: entry.notes ? String(entry.notes).slice(0, 400) : undefined,
  };

  const nextList = [newEntry, ...currentList].slice(0, 25);

  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: "performance_lighthouse_reports",
      value: nextList,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/performance");
  return { success: true };
}
