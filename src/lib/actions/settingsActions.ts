"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { Profile } from "@/store/types";
import { isUsernameReservedForUser, normalizeUsernameInput, validateUsername } from "@/utils/username";
import { safeUrl } from "@/lib/security/safe";

const ALLOWED_SETTINGS_CATEGORIES = new Set(["appearance", "notifications", "privacy", "language", "future_2fa_enabled"]);

const ALLOWED_SOCIAL_KEYS = new Set([
  "twitter",
  "x",
  "instagram",
  "facebook",
  "linkedin",
  "youtube",
  "github",
  "telegram",
  "whatsapp",
  "threads",
  "website",
  "designation",
  "current_role",
  "institution",
  "expertise_tags",
  "orcid_id",
  "google_scholar_url",
  "academic_credentials",
  "education",
  "academic_background",
  "research_interests",
  "professional_experience",
  "social_contributions",
  "publications_list",
  "public_visibility",
  "city",
  "state",
  "country",
]);

function sanitizeSocialLinks(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    if (!ALLOWED_SOCIAL_KEYS.has(key)) continue;
    if (
      ["twitter", "x", "instagram", "facebook", "linkedin", "youtube", "github", "telegram", "threads", "website", "google_scholar_url"].includes(key)
    ) {
      if (typeof value === "string" && value.trim()) {
        const cleaned = safeUrl(value, "");
        if (cleaned) result[key] = cleaned;
      } else if (value === "" || value === null) {
        delete result[key];
      }
    } else {
      result[key] = value;
    }
  }
  return result;
}

export async function getUserSettings() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { data, error } = await supabase
    .from("user_settings")
    .select("id, appearance, notifications, privacy, language, future_2fa_enabled, updated_at")
    .eq("id", user.id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      const { data: newData, error: insertError } = await supabase
        .from("user_settings")
        .insert([{ id: user.id }])
        .select("id, appearance, notifications, privacy, language, future_2fa_enabled, updated_at")
        .single();

      if (!insertError && newData) return newData;

      return {
        appearance: { theme: "system", fontSize: "medium", readingWidth: "standard", reducedMotion: false, highContrast: false },
        notifications: { email: true, inApp: true, digest: "weekly", community: true, comments: true, mentions: true, editorial: true },
        privacy: { profileVisibility: "public", activityVisibility: "public", searchable: true },
        language: { interfaceLanguage: "hi", contentLanguage: "hi", bilingualMode: false },
        future_2fa_enabled: false,
      };
    }
    throw error;
  }

  return data;
}

export async function updateUserSettings(category: string, data: Record<string, unknown> | boolean) {
  if (!ALLOWED_SETTINGS_CATEGORIES.has(category)) {
    throw new Error("Invalid settings category.");
  }
  if (category === "future_2fa_enabled") {
    if (typeof data !== "boolean") {
      throw new Error("Invalid 2FA preference value.");
    }
  } else if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid settings payload.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));

  if (!user) {
    throw new Error("Unauthorized");
  }

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (category === "appearance") {
    const raw = data as Record<string, unknown>;
    const theme =
      raw.theme === "light" || raw.theme === "dark" || raw.theme === "system"
        ? raw.theme
        : "system";
    const fontSize =
      raw.fontSize === "small" || raw.fontSize === "medium" || raw.fontSize === "large"
        ? raw.fontSize
        : "medium";
    const readingWidth = raw.readingWidth === "wide" ? "wide" : "standard";
    const themeUpdatedAt =
      typeof raw.themeUpdatedAt === "number" && Number.isFinite(raw.themeUpdatedAt)
        ? raw.themeUpdatedAt
        : Date.now();
    updatePayload.appearance = {
      theme,
      fontSize,
      readingWidth,
      reducedMotion: Boolean(raw.reducedMotion),
      highContrast: Boolean(raw.highContrast),
      themeUpdatedAt,
    };
  } else {
    updatePayload[category] = data;
  }

  const { error } = await supabase
    .from("user_settings")
    .update(updatePayload)
    .eq("id", user.id);

  if (error) {
    throw error;
  }

  revalidatePath(`/settings/${category}`);
  return { success: true };
}

/**
 * Server-side username availability check enforcing syntax, reserved words,
 * and case-insensitive uniqueness against public.profiles (excluding current user).
 */
export async function checkUsernameAvailability(rawUsername: string): Promise<{
  available: boolean;
  reason: "available" | "current" | "required" | "invalid" | "reserved" | "taken" | "error";
  normalized: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const normalized = (rawUsername || "").trim().toLowerCase();
  if (!normalized) {
    return { available: false, reason: "required", normalized: "" };
  }

  const syntax = validateUsername(normalized, user?.id ?? null);
  if (!syntax.valid) {
    const isReserved = isUsernameReservedForUser(normalized, user?.id ?? null);
    return {
      available: false,
      reason: isReserved ? "reserved" : "invalid",
      normalized,
    };
  }

  if (user) {
    const { data: own } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();
    if (own?.username && own.username.toLowerCase() === normalized) {
      return { available: true, reason: "current", normalized };
    }
  }

  const { data: existing, error } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", normalized)
    .limit(1);

  if (error) {
    return { available: false, reason: "error", normalized };
  }

  if (existing && existing.length > 0 && existing[0].id !== user?.id) {
    return { available: false, reason: "taken", normalized };
  }

  return { available: true, reason: "available", normalized };
}

/**
 * Updates only explicitly allowlisted self-editable profile fields.
 * Privileged columns (role, status, verified, verification_type, badges, views_count, badge_color)
 * can NEVER be modified through this action.
 */
export async function updateUserAccount(data: Partial<Profile>) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid profile update payload.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { data: currentProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id, name, username, slug, bio, avatar_url, cover_url, website, location, social_links, username_changed_at, previous_username")
    .eq("id", user.id)
    .single();

  if (profileError && profileError.code !== "PGRST116") {
    throw profileError;
  }

  const existingProfile = currentProfile || ({} as Record<string, unknown>);
  const existingSocialLinks =
    existingProfile.social_links && typeof existingProfile.social_links === "object"
      ? (existingProfile.social_links as Record<string, unknown>)
      : {};

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof data.name === "string") {
    const cleanName = data.name.trim();
    if (!cleanName || cleanName.length > 100) {
      throw new Error("नाम 1-100 वर्णों के बीच होना चाहिए।");
    }
    updatePayload.name = cleanName;
  }

  if (typeof data.bio === "string") {
    updatePayload.bio = data.bio.trim().slice(0, 1000);
  } else if (data.bio === null) {
    updatePayload.bio = null;
  }

  if (typeof data.avatar_url === "string") {
    const cleaned = safeUrl(data.avatar_url, "");
    if (!cleaned && data.avatar_url.trim() !== "") {
      throw new Error("अमान्य अवतार URL।");
    }
    updatePayload.avatar_url = cleaned || null;
  }

  if (typeof data.cover_url === "string") {
    const cleaned = safeUrl(data.cover_url, "");
    if (!cleaned && data.cover_url.trim() !== "") {
      throw new Error("अमान्य कवर इमेज URL।");
    }
    updatePayload.cover_url = cleaned || null;
  }

  if (typeof data.website === "string") {
    const rawSite = data.website.trim();
    if (!rawSite) {
      updatePayload.website = null;
    } else {
      const cleaned = safeUrl(rawSite, "");
      if (!cleaned || cleaned === "#") {
        throw new Error("कृपया मान्य वेबसाइट URL (https://...) दर्ज करें।");
      }
      updatePayload.website = cleaned;
    }
  } else if (data.website === null) {
    updatePayload.website = null;
  }

  // Handle username change with case-insensitive uniqueness and validation
  if (typeof data.username === "string") {
    const rawUsername = normalizeUsernameInput(data.username);
    const validation = validateUsername(rawUsername, user.id);
    if (!validation.valid) {
      throw new Error(validation.error || "अमान्य उपयोगकर्ता नाम।");
    }

    if (isUsernameReservedForUser(rawUsername, user.id)) {
      throw new Error("यह उपयोगकर्ता नाम आरक्षित है।");
    }

    const { data: existingUser } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", rawUsername)
      .neq("id", user.id)
      .maybeSingle();

    if (existingUser) {
      throw new Error("यह उपयोगकर्ता नाम (Username) पहले से उपयोग में है।");
    }

    const prevUsername = typeof existingProfile.username === "string" ? existingProfile.username : null;
    if (prevUsername && prevUsername.toLowerCase() !== rawUsername) {
      const { error: historyErr } = await supabase.from("username_history").insert({
        user_id: user.id,
        old_username: prevUsername,
        new_username: rawUsername,
      });
      if (historyErr) {
        console.warn("username_history insert skipped:", historyErr.code || historyErr.message);
      }
      updatePayload.previous_username = prevUsername;
      updatePayload.username_changed_at = new Date().toISOString();
    }

    updatePayload.username = rawUsername;
    updatePayload.slug = rawUsername;
  }

  // Safe social_links merge — never permits verification_badge / reputation spoofing
  let nextSocialLinks: Record<string, unknown> = { ...existingSocialLinks };
  let socialChanged = false;

  if (data.social_links && typeof data.social_links === "object") {
    nextSocialLinks = sanitizeSocialLinks(nextSocialLinks, data.social_links as Record<string, unknown>);
    socialChanged = true;
  }

  // Safe academic/professional self-declared metadata stored in social_links JSONB
  const selfProfileMetaFields = [
    "designation",
    "institution",
    "expertise_tags",
    "orcid_id",
    "google_scholar_url",
    "academic_credentials",
    "education",
    "academic_background",
    "research_interests",
    "professional_experience",
    "social_contributions",
    "publications_list",
  ] as const;

  for (const field of selfProfileMetaFields) {
    const val = (data as Record<string, unknown>)[field];
    if (val !== undefined) {
      if (field === "google_scholar_url" && typeof val === "string" && val.trim()) {
        const cleaned = safeUrl(val, "");
        if (cleaned) nextSocialLinks[field] = cleaned;
      } else {
        nextSocialLinks[field] = val;
      }
      socialChanged = true;
    }
  }

  if (data.publicVisibility !== undefined) {
    nextSocialLinks.public_visibility = data.publicVisibility;
    socialChanged = true;
  }

  // Location fields: live profiles table stores `location` text (not separate city/state/country columns)
  if (typeof data.city === "string" || typeof data.state === "string" || typeof data.country === "string") {
    const cleanCity = typeof data.city === "string" ? data.city.trim().slice(0, 80) : String(existingSocialLinks.city || "");
    const cleanState = typeof data.state === "string" ? data.state.trim().slice(0, 80) : String(existingSocialLinks.state || "");
    const cleanCountry = typeof data.country === "string" ? data.country.trim().slice(0, 80) : String(existingSocialLinks.country || "");

    nextSocialLinks.city = cleanCity;
    nextSocialLinks.state = cleanState;
    nextSocialLinks.country = cleanCountry;
    socialChanged = true;

    const parts = [cleanCity, cleanState, cleanCountry].filter(Boolean);
    updatePayload.location = parts.length > 0 ? parts.join(", ") : null;
  } else if (typeof data.location === "string") {
    updatePayload.location = data.location.trim().slice(0, 200) || null;
  }

  if (socialChanged) {
    updatePayload.social_links = nextSocialLinks;
  }

  const { data: updatedProfile, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id)
    .select("id, name, role, status, bio, avatar_url, social_links, badges, views_count, created_at, updated_at, verified, verification_type, badge_color, cover_url, website, location, slug, username, username_changed_at, previous_username")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("यह उपयोगकर्ता नाम (Username) पहले से उपयोग में है।");
    }
    throw new Error(error.message);
  }

  revalidatePath("/settings/account");
  if (updatedProfile?.username) {
    revalidatePath(`/u/${updatedProfile.username}`);
  }
  return { success: true, user: updatedProfile };
}

export async function updateAvatarUrl(avatar_url: string) {
  const cleaned = safeUrl(avatar_url, "");
  if (!cleaned || cleaned === "#") {
    throw new Error("अमान्य अवतार URL।");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: cleaned, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    throw error;
  }

  revalidatePath("/settings/account");
  return { success: true };
}

export async function getUserLoginHistory() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { data, error } = await supabase
    .from("user_login_history")
    .select("id, user_id, login_time, ip_address, user_agent, location, device_info, success")
    .eq("user_id", user.id)
    .order("login_time", { ascending: false })
    .limit(10);

  if (error) {
    throw error;
  }

  return data;
}

const ALLOWED_SECURITY_EVENTS = new Set([
  "PASSWORD_CHANGED",
  "MFA_ENROLLED",
  "MFA_UNENROLLED",
  "LOGOUT_OTHER_DEVICES",
  "LOGOUT_ALL_DEVICES",
  "LOGOUT_CURRENT_DEVICE",
]);

/**
 * Logs allowlisted account security events without storing secrets or passwords.
 */
export async function logSecurityEvent(
  eventType: string,
  details?: { method?: string }
): Promise<{ ok: boolean }> {
  if (!ALLOWED_SECURITY_EVENTS.has(eventType)) {
    return { ok: false };
  }
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    if (!user) return { ok: false };

    await supabase.from("governance_audit_logs").insert({
      action: `SECURITY_${eventType}`,
      entity_type: "auth_account",
      entity_id: user.id,
      performed_by: user.id,
      metadata: {
        method: typeof details?.method === "string" ? details.method.slice(0, 40) : "web",
        at: new Date().toISOString(),
      },
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

