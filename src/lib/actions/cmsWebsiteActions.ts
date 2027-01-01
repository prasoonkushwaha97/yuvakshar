"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { invalidatePublicContent } from "@/lib/cache/revalidatePublic";
import { isUuid, safeUrl } from "@/lib/security/safe";
import { readSectionConfig } from "@/lib/cms/homepagePlan";
import { logGovernanceAction } from "./governanceAuditActions";

export interface HomepageSectionRecord {
  id: string;
  section_type: string;
  title: string;
  subtitle: string;
  sort_order: number;
  is_active: boolean;
  updated_at: string;
  category_id?: string | null;
  article_count?: number;
}

export interface HomepageLayoutRecord {
  id: string;
  name: string;
  version: number;
  is_published: boolean;
  created_at: string;
}

export interface SeoSettingRecord {
  id: string;
  route_path: string;
  meta_title: string;
  meta_description: string;
  open_graph_image: string;
  canonical_url: string;
  robots: string;
  updated_at: string;
}

export interface FeatureFlagRecord {
  id: string;
  flag_key: string;
  name: string;
  description: string;
  is_enabled: boolean;
  updated_at: string;
}

function toSectionSource(configuration: unknown) {
  const { categoryId, articleCount } = readSectionConfig(configuration);
  return { category_id: categoryId, article_count: articleCount };
}

export async function getHomepageCmsOverview(): Promise<{
  sections: HomepageSectionRecord[];
  layouts: HomepageLayoutRecord[];
}> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const [secRes, layRes] = await Promise.all([
    supabaseAdmin
      .from("homepage_sections")
      .select("id, section_type, title, subtitle, configuration, sort_order, is_active, updated_at")
      .order("sort_order", { ascending: true }),
    supabaseAdmin
      .from("homepage_layouts")
      .select("id, name, version, is_published, created_at")
      .order("version", { ascending: false })
      .limit(20),
  ]);

  return {
    sections: (secRes.data || []).map((s) => ({
      id: String(s.id),
      section_type: String(s.section_type || "custom"),
      title: String(s.title || ""),
      subtitle: String(s.subtitle || ""),
      sort_order: Number(s.sort_order || 0),
      is_active: Boolean(s.is_active),
      updated_at: String(s.updated_at || ""),
      ...toSectionSource(s.configuration),
    })),
    layouts: (layRes.data || []).map((l) => ({
      id: String(l.id),
      name: String(l.name || "Layout"),
      version: Number(l.version || 1),
      is_published: Boolean(l.is_published),
      created_at: String(l.created_at || ""),
    })),
  };
}

export async function saveHomepageSection(input: {
  id?: string;
  section_type: string;
  title: string;
  subtitle?: string;
  sort_order: number;
  is_active: boolean;
  category_id?: string | null;
  article_count?: number;
}): Promise<{ success: boolean; section?: HomepageSectionRecord; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const cleanType = String(input.section_type || "").trim().slice(0, 60);
  const cleanTitle = String(input.title || "").trim().slice(0, 160);
  const cleanSubtitle = String(input.subtitle || "").trim().slice(0, 260);
  if (!cleanType || !cleanTitle) {
    return { success: false, error: "Section type and title are required" };
  }

  const nowIso = new Date().toISOString();

  // Merge the content source into `configuration` without dropping other keys.
  let configuration: Record<string, unknown> = {};
  if (input.id && isUuid(input.id)) {
    const { data: current, error } = await supabaseAdmin
      .from("homepage_sections")
      .select("configuration")
      .eq("id", input.id)
      .single();
    if (error) return { success: false, error: error.message };
    configuration = { ...((current?.configuration as Record<string, unknown>) || {}) };
  }
  if (input.category_id !== undefined) configuration.category_id = input.category_id || null;
  if (input.article_count !== undefined) configuration.article_count = input.article_count;
  const source = readSectionConfig(configuration);
  if (input.category_id !== undefined) configuration.category_id = source.categoryId;
  if (input.article_count !== undefined) configuration.article_count = source.articleCount;

  let savedRow: Record<string, unknown> | null = null;
  if (input.id && isUuid(input.id)) {
    const { data, error } = await supabaseAdmin
      .from("homepage_sections")
      .update({
        section_type: cleanType,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        configuration,
        sort_order: Math.max(0, Math.floor(Number(input.sort_order) || 0)),
        is_active: Boolean(input.is_active),
        updated_at: nowIso,
      })
      .eq("id", input.id)
      .select("id, section_type, title, subtitle, sort_order, is_active, updated_at")
      .single();
    if (error) return { success: false, error: error.message };
    savedRow = data as Record<string, unknown>;
    await logGovernanceAction("HOMEPAGE_SECTION_UPDATED", "homepage_sections", input.id, {
      title: cleanTitle,
      is_active: Boolean(input.is_active),
    });
  } else {
    const { data, error } = await supabaseAdmin
      .from("homepage_sections")
      .insert({
        section_type: cleanType,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        configuration,
        sort_order: Math.max(0, Math.floor(Number(input.sort_order) || 0)),
        is_active: Boolean(input.is_active),
        updated_at: nowIso,
      })
      .select("id, section_type, title, subtitle, sort_order, is_active, updated_at")
      .single();
    if (error) return { success: false, error: error.message };
    savedRow = data as Record<string, unknown>;
    await logGovernanceAction("HOMEPAGE_SECTION_CREATED", "homepage_sections", String(data.id), {
      title: cleanTitle,
    });
  }

  invalidatePublicContent(["homepage"], ["/"]);
  revalidatePath("/admin/cms/homepage");
  return {
    success: true,
    section: savedRow
      ? {
          id: String(savedRow.id),
          section_type: String(savedRow.section_type || cleanType),
          title: String(savedRow.title || cleanTitle),
          subtitle: String(savedRow.subtitle || ""),
          sort_order: Number(savedRow.sort_order || 0),
          is_active: Boolean(savedRow.is_active),
          updated_at: String(savedRow.updated_at || nowIso),
          ...toSectionSource(configuration),
        }
      : undefined,
  };
}

export async function toggleHomepageSectionActive(
  id: string,
  is_active: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(id)) return { success: false, error: "Invalid section ID" };
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const { error } = await supabaseAdmin
    .from("homepage_sections")
    .update({ is_active: Boolean(is_active), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  await logGovernanceAction("HOMEPAGE_SECTION_TOGGLED", "homepage_sections", id, {
    is_active: Boolean(is_active),
  });
  invalidatePublicContent(["homepage"], ["/"]);
  revalidatePath("/admin/cms/homepage");
  return { success: true };
}

export async function reorderHomepageSections(
  orderedIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const valid = orderedIds.filter(isUuid);
  for (let i = 0; i < valid.length; i += 1) {
    const { error } = await supabaseAdmin
      .from("homepage_sections")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", valid[i]);
    if (error) return { success: false, error: error.message };
  }
  await logGovernanceAction("HOMEPAGE_SECTIONS_REORDERED", "homepage_sections", null, {
    count: valid.length,
  });
  invalidatePublicContent(["homepage"], ["/"]);
  revalidatePath("/admin/cms/homepage");
  return { success: true };
}

export async function deleteHomepageSection(
  id: string
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(id)) return { success: false, error: "Invalid section ID" };
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const { error } = await supabaseAdmin
    .from("homepage_sections")
    .delete()
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  await logGovernanceAction("HOMEPAGE_SECTION_DELETED", "homepage_sections", id);
  invalidatePublicContent(["homepage"], ["/"]);
  revalidatePath("/admin/cms/homepage");
  return { success: true };
}

export async function getSeoSettingsList(): Promise<SeoSettingRecord[]> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const { data, error } = await supabaseAdmin
    .from("seo_settings")
    .select("id, route_path, meta_title, meta_description, open_graph_image, canonical_url, robots, updated_at")
    .order("route_path", { ascending: true });

  if (error) throw new Error(error.message);

  return (data || []).map((r) => ({
    id: String(r.id),
    route_path: String(r.route_path || "/"),
    meta_title: String(r.meta_title || ""),
    meta_description: String(r.meta_description || ""),
    open_graph_image: String(r.open_graph_image || ""),
    canonical_url: String(r.canonical_url || ""),
    robots: String(r.robots || "index, follow"),
    updated_at: String(r.updated_at || ""),
  }));
}

export async function saveSeoSetting(input: {
  id?: string;
  route_path: string;
  meta_title: string;
  meta_description: string;
  open_graph_image?: string;
  canonical_url?: string;
  robots?: string;
}): Promise<{ success: boolean; item?: SeoSettingRecord; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const routePath = String(input.route_path || "").trim();
  if (!routePath.startsWith("/") || routePath.startsWith("//") || routePath.length > 200) {
    return { success: false, error: "Route path must start with a single /" };
  }
  const ogImg = input.open_graph_image ? safeUrl(input.open_graph_image, "") : "";
  const canonical = input.canonical_url ? safeUrl(input.canonical_url, "") : "";
  const payload = {
    route_path: routePath,
    meta_title: String(input.meta_title || "").trim().slice(0, 160),
    meta_description: String(input.meta_description || "").trim().slice(0, 320),
    open_graph_image: ogImg || null,
    canonical_url: canonical || null,
    robots: String(input.robots || "index, follow").trim().slice(0, 80),
    updated_at: new Date().toISOString(),
  };

  let saved: Record<string, unknown> | null = null;
  if (input.id && isUuid(input.id)) {
    const { data, error } = await supabaseAdmin
      .from("seo_settings")
      .update(payload)
      .eq("id", input.id)
      .select("id, route_path, meta_title, meta_description, open_graph_image, canonical_url, robots, updated_at")
      .single();
    if (error) return { success: false, error: error.message };
    saved = data as Record<string, unknown>;
  } else {
    const { data, error } = await supabaseAdmin
      .from("seo_settings")
      .upsert(payload, { onConflict: "route_path" })
      .select("id, route_path, meta_title, meta_description, open_graph_image, canonical_url, robots, updated_at")
      .single();
    if (error) return { success: false, error: error.message };
    saved = data as Record<string, unknown>;
  }

  await logGovernanceAction("SEO_SETTING_SAVED", "seo_settings", saved?.id ? String(saved.id) : null, {
    route_path: routePath,
  });
  invalidatePublicContent(["site-settings"], [routePath, "/sitemap.xml"]);
  revalidatePath("/admin/cms/seo");
  return {
    success: true,
    item: saved
      ? {
          id: String(saved.id),
          route_path: String(saved.route_path || routePath),
          meta_title: String(saved.meta_title || ""),
          meta_description: String(saved.meta_description || ""),
          open_graph_image: String(saved.open_graph_image || ""),
          canonical_url: String(saved.canonical_url || ""),
          robots: String(saved.robots || "index, follow"),
          updated_at: String(saved.updated_at || payload.updated_at),
        }
      : undefined,
  };
}

export async function getFeatureFlagsList(): Promise<FeatureFlagRecord[]> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const { data, error } = await supabaseAdmin
    .from("feature_flags")
    .select("id, flag_key, name, description, is_enabled, updated_at")
    .order("flag_key", { ascending: true });

  if (error) return [];
  return (data || []).map((f) => ({
    id: String(f.id),
    flag_key: String(f.flag_key || ""),
    name: String(f.name || f.flag_key || ""),
    description: String(f.description || ""),
    is_enabled: Boolean(f.is_enabled),
    updated_at: String(f.updated_at || ""),
  }));
}

export async function toggleFeatureFlag(
  id: string,
  is_enabled: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(id)) return { success: false, error: "Invalid flag ID" };
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const { error } = await supabaseAdmin
    .from("feature_flags")
    .update({ is_enabled: Boolean(is_enabled), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  await logGovernanceAction("FEATURE_FLAG_TOGGLED", "feature_flags", id, {
    is_enabled: Boolean(is_enabled),
  });
  invalidatePublicContent(["site-settings"], ["/"]);
  revalidatePath("/admin/cms/settings");
  return { success: true };
}
