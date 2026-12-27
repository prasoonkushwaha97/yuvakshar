"use server";

import { revalidatePath } from "next/cache";
import { invalidatePublicContent } from "@/lib/cache/revalidatePublic";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, safeUrl } from "@/lib/security/safe";
import { notifyBrandingUpdated, notifyLogoChanged, notifySeoUpdated } from "@/lib/notificationService";

export async function getSiteSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value, description, group_name, is_public, updated_at")
    .eq("is_public", true);

  if (error) {
    console.error("Error fetching site settings:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function updateSiteSetting(key: string, value: unknown, is_public: boolean = true) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    return { success: false, error: "Unauthorized" };
  }

  const cleanKey = typeof key === "string" ? key.trim() : "";
  if (!cleanKey || !/^[a-zA-Z0-9_.-]{2,80}$/.test(cleanKey)) {
    return { success: false, error: "Invalid setting key" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("site_settings")
    .upsert(
      {
        key: cleanKey,
        value,
        is_public: Boolean(is_public),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

  if (error) {
    console.error(`Error updating setting ${cleanKey}:`, error.code || error.message);
    return { success: false, error: error.message };
  }

  const lk = cleanKey.toLowerCase();
  if (lk.includes("logo")) {
    notifyLogoChanged().catch(() => {});
  } else if (lk.includes("seo") || lk.includes("meta")) {
    notifySeoUpdated().catch(() => {});
  } else if (lk.includes("brand") || lk.includes("color") || lk.includes("theme") || lk.includes("favicon")) {
    notifyBrandingUpdated().catch(() => {});
  }

  invalidatePublicContent(["site-settings", "homepage"], ["/"]);
  revalidatePath("/", "layout");
  revalidatePath("/admin/cms/settings");
  return { success: true };
}

export async function getFeatureFlags() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("feature_flags")
    .select("flag_key, is_enabled, description, updated_at");

  if (error) {
    console.error("Error fetching feature flags:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function toggleFeatureFlag(flag_key: string, is_enabled: boolean) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  if (typeof flag_key !== "string" || !/^[a-zA-Z0-9_.-]{2,80}$/.test(flag_key.trim())) {
    return { success: false, error: "Invalid flag key" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("feature_flags")
    .update({ is_enabled: Boolean(is_enabled) })
    .eq("flag_key", flag_key.trim());

  if (error) {
    return { success: false, error: error.message };
  }

  invalidatePublicContent(["site-settings", "homepage"], ["/"]);
  revalidatePath("/", "layout");
  return { success: true };
}

export async function getNavigationMenus() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("navigation_menus")
    .select("id, name, slug, description, navigation_items(id, menu_id, parent_id, label, url, icon, sort_order, is_active, target, required_role)")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching navigation menus:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function createNavigationItem(menu_id: string, label: string, url: string, sort_order: number) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };
  if (!isUuid(menu_id)) return { success: false, error: "Invalid menu ID" };

  const cleanLabel = typeof label === "string" ? label.trim().slice(0, 100) : "";
  const cleanUrl = safeUrl(url, "");
  if (!cleanLabel) return { success: false, error: "Label is required" };
  if (!cleanUrl) return { success: false, error: "Invalid URL (use a relative /path or https:// URL)" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("navigation_items")
    .insert([{ menu_id, label: cleanLabel, url: cleanUrl, sort_order: Math.floor(Number(sort_order) || 0) }]);

  if (error) {
    return { success: false, error: error.message };
  }
  invalidatePublicContent(["navigation", "site-settings"], ["/"]);
  revalidatePath("/", "layout");
  revalidatePath("/admin/cms/navigation");
  return { success: true };
}

export async function deleteNavigationItem(item_id: string) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };
  if (!isUuid(item_id)) return { success: false, error: "Invalid item ID" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("navigation_items")
    .delete()
    .eq("id", item_id);

  if (error) {
    return { success: false, error: error.message };
  }
  invalidatePublicContent(["navigation", "site-settings"], ["/"]);
  revalidatePath("/", "layout");
  revalidatePath("/admin/cms/navigation");
  return { success: true };
}

export async function getHomepageSections() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("homepage_sections")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Error fetching homepage sections:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function updateHomepageSection(id: string, updates: Record<string, unknown>) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };
  if (!isUuid(id)) return { success: false, error: "Invalid section ID" };

  const allowedKeys = new Set(["title", "section_type", "sort_order", "is_visible", "is_active", "category_id", "article_count", "config"]);
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(updates || {})) {
    if (allowedKeys.has(k)) filtered[k] = v;
  }
  if (Object.keys(filtered).length === 0) {
    return { success: false, error: "No valid fields provided" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("homepage_sections")
    .update(filtered)
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }
  invalidatePublicContent(["homepage", "public-articles"], ["/"]);
  revalidatePath("/", "layout");
  return { success: true };
}

export async function getAdvertisements() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("advertisements")
    .select("id, name, placement_id, ad_type, target_url, is_active, start_date, end_date, impressions, clicks, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching ads:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function getAllAdvertisementsForAdmin() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("advertisements")
    .select("id, name, placement_id, ad_type, ad_code, target_url, is_active, start_date, end_date, impressions, clicks, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching admin ads:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function updateAdvertisement(id: string, updates: Record<string, unknown>) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };
  if (!isUuid(id)) return { success: false, error: "Invalid ad ID" };

  const allowedKeys = new Set(["name", "placement_id", "ad_code", "ad_type", "target_url", "is_active", "start_date", "end_date"]);
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(updates || {})) {
    if (!allowedKeys.has(k)) continue;
    if (k === "target_url" && typeof v === "string" && v.trim()) {
      const cleaned = safeUrl(v, "");
      if (!cleaned) return { success: false, error: "Invalid target URL" };
      filtered[k] = cleaned;
    } else {
      filtered[k] = v;
    }
  }
  if (Object.keys(filtered).length === 0) {
    return { success: false, error: "No valid fields provided" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("advertisements")
    .update({ ...filtered, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }
  invalidatePublicContent(["ads"], ["/"]);
  revalidatePath("/", "layout");
  revalidatePath("/admin/cms/ads");
  return { success: true };
}

export async function getSeoSettings() {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seo_settings")
    .select("id, route_path, meta_title, meta_description, open_graph_image, twitter_card, canonical_url, structured_data, robots, created_at, updated_at");

  if (error) {
    console.error("Error fetching SEO settings:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function updateSeoSetting(id: string, updates: Record<string, unknown>) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };
  if (!isUuid(id)) return { success: false, error: "Invalid SEO setting ID" };

  const allowedKeys = new Set(["meta_title", "meta_description", "open_graph_image", "twitter_card", "canonical_url", "structured_data", "robots"]);
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(updates || {})) {
    if (!allowedKeys.has(k)) continue;
    if ((k === "open_graph_image" || k === "canonical_url") && typeof v === "string" && v.trim()) {
      const cleaned = safeUrl(v, "");
      if (!cleaned) return { success: false, error: `Invalid URL for ${k}` };
      filtered[k] = cleaned;
    } else {
      filtered[k] = v;
    }
  }
  if (Object.keys(filtered).length === 0) {
    return { success: false, error: "No valid fields provided" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("seo_settings")
    .update({ ...filtered, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }
  invalidatePublicContent(["site-settings"], ["/"]);
  revalidatePath("/", "layout");
  return { success: true };
}
