import { cache } from "react";
import { createClient } from "@/utils/supabase/server";
import { getCanonicalRoleName, normalizeRoleSlug } from "@/lib/security/safe";

// Canonical RBAC Types
export type Role = {
  id: string;
  name: string;
  slug: string;
  is_system_role: boolean;
};

export type Permission = {
  id: string;
  name: string;
  slug: string;
  category: string;
};

/**
 * Canonical DB-backed RBAC service.
 * Authorization is derived exclusively from `public.profiles.role` and `public.profiles.status`
 * (aligned with migrations 040 and 041). No hardcoded email bypasses exist.
 * All DB lookups are deduplicated per request via React `cache()`.
 */

// 1. getCurrentUser
export const getCurrentUser = cache(async () => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth
      .getUser()
      .catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));
    if (error || !user) return null;
    return user;
  } catch (error) {
    console.error("Error getting current user:", error);
    return null;
  }
});

// 2. getCurrentUserProfileRole (checks active status)
export const getCurrentUserProfileStatus = cache(async (): Promise<{ role: string; status: string } | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  try {
    const supabase = await createClient();
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .single();

    if (error || !profile?.role) {
      return null;
    }

    return {
      role: profile.role,
      status: (profile.status || "active").toLowerCase(),
    };
  } catch (error) {
    console.error("Exception fetching user profile role:", error);
    return null;
  }
});

// 3. getCurrentUserRoles
export const getCurrentUserRoles = cache(async (): Promise<Role[]> => {
  const info = await getCurrentUserProfileStatus();
  if (!info) return [];

  // Suspended, banned, or deactivated accounts retain zero privileges
  if (info.status !== "active") {
    return [];
  }

  const normalizedSlug = normalizeRoleSlug(info.role);
  const canonicalName = getCanonicalRoleName(info.role);
  if (!normalizedSlug || !canonicalName) {
    return [];
  }

  return [
    {
      id: normalizedSlug,
      name: canonicalName,
      slug: normalizedSlug,
      is_system_role: true,
    },
  ];
});

// Role -> canonical permission mapping matching approved hierarchy
const ROLE_PERMISSIONS_MAP: Record<string, Permission[]> = {
  founder: [
    { id: "manage_system", name: "Manage System", slug: "manage_system", category: "system" },
    { id: "manage_users", name: "Manage Users", slug: "manage_users", category: "admin" },
    { id: "manage_roles", name: "Manage Roles", slug: "manage_roles", category: "admin" },
    { id: "manage_articles", name: "Manage Articles", slug: "manage_articles", category: "editorial" },
    { id: "publish_article", name: "Publish Article", slug: "publish_article", category: "editorial" },
    { id: "manage_contact_messages", name: "Manage Contact Messages", slug: "manage_contact_messages", category: "admin" },
    { id: "manage_settings", name: "Manage Settings", slug: "manage_settings", category: "system" },
    { id: "manage_categories", name: "Manage Categories", slug: "manage_categories", category: "editorial" },
  ],
  admin: [
    { id: "manage_system", name: "Manage System", slug: "manage_system", category: "system" },
    { id: "manage_users", name: "Manage Users", slug: "manage_users", category: "admin" },
    { id: "manage_articles", name: "Manage Articles", slug: "manage_articles", category: "editorial" },
    { id: "publish_article", name: "Publish Article", slug: "publish_article", category: "editorial" },
    { id: "manage_contact_messages", name: "Manage Contact Messages", slug: "manage_contact_messages", category: "admin" },
    { id: "manage_settings", name: "Manage Settings", slug: "manage_settings", category: "system" },
    { id: "manage_categories", name: "Manage Categories", slug: "manage_categories", category: "editorial" },
  ],
  editor: [
    { id: "manage_articles", name: "Manage Articles", slug: "manage_articles", category: "editorial" },
    { id: "publish_article", name: "Publish Article", slug: "publish_article", category: "editorial" },
    { id: "manage_categories", name: "Manage Categories", slug: "manage_categories", category: "editorial" },
  ],
  member: [],
};

// 4. getCurrentUserPermissions
export const getCurrentUserPermissions = cache(async (): Promise<Permission[]> => {
  const roles = await getCurrentUserRoles();
  if (roles.length === 0) return [];

  const permMap = new Map<string, Permission>();
  for (const role of roles) {
    const perms = ROLE_PERMISSIONS_MAP[role.slug] || [];
    for (const p of perms) {
      permMap.set(p.slug, p);
    }
  }
  return Array.from(permMap.values());
});

// 5. Authorization Helpers (case-insensitive normalization)
export const hasRole = async (roleSlug: string): Promise<boolean> => {
  const target = normalizeRoleSlug(roleSlug);
  if (!target) return false;
  const roles = await getCurrentUserRoles();
  return roles.some((r) => r.slug === target);
};

export const hasAnyRole = async (roleSlugs: string[]): Promise<boolean> => {
  const targets = new Set(
    roleSlugs
      .map((s) => normalizeRoleSlug(s))
      .filter((s): s is string => s !== null)
  );
  if (targets.size === 0) return false;
  const roles = await getCurrentUserRoles();
  return roles.some((r) => targets.has(r.slug));
};

export const hasPermission = async (permissionSlug: string): Promise<boolean> => {
  const normalizedTarget = permissionSlug.trim().toLowerCase().replace(/-/g, "_");
  const permissions = await getCurrentUserPermissions();
  return permissions.some((p) => p.slug === normalizedTarget);
};

/**
 * Separate magazine publishing capability:
 * Only an active Founder OR the single active Editor explicitly delegated by a Founder
 * in `public.magazine_publisher_delegation`. Admin is ALWAYS denied final issue release.
 */
export const canPublishMagazineIssueForUser = async (userId: string): Promise<boolean> => {
  if (!userId) return false;
  try {
    const supabase = await createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", userId)
      .maybeSingle();

    if (!profile || (profile.status || "active").toLowerCase() !== "active") {
      return false;
    }

    const roleSlug = normalizeRoleSlug(profile.role);
    if (roleSlug === "founder") return true;
    if (roleSlug !== "editor") return false;

    const { data: delegation } = await supabase
      .from("magazine_publisher_delegation")
      .select("editor_id")
      .eq("id", 1)
      .maybeSingle();

    return Boolean(delegation?.editor_id && delegation.editor_id === userId);
  } catch {
    return false;
  }
};

export const canPublishMagazineIssue = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  return canPublishMagazineIssueForUser(user.id);
});

export const canAssignMagazinePublisher = cache(async (): Promise<boolean> => {
  return hasRole("founder");
});

// 6. Role Resolution Helper
const ROLE_PRIORITY = ["founder", "admin", "editor", "member"];

export const getHighestRole = (roles: { name: string }[]): string | null => {
  if (!roles || roles.length === 0) return null;

  let highestIndex = ROLE_PRIORITY.length;
  let highestRole: string | null = null;

  for (const role of roles) {
    const slug = normalizeRoleSlug(role.name);
    if (!slug) continue;
    const index = ROLE_PRIORITY.indexOf(slug);
    if (index !== -1 && index < highestIndex) {
      highestIndex = index;
      highestRole = getCanonicalRoleName(slug);
    }
  }

  return highestRole;
};

/**
 * Reads the current session's Authenticator Assurance Level from Supabase Auth.
 * When `nextLevel === "aal2"`, the user has a verified MFA factor enrolled and
 * MUST satisfy AAL2 before executing sensitive privileged operations.
 */
export const getAuthAssuranceLevel = cache(async (): Promise<{
  currentLevel: string | null;
  nextLevel: string | null;
}> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      return { currentLevel: null, nextLevel: null };
    }
    return {
      currentLevel: data.currentLevel || null,
      nextLevel: data.nextLevel || null,
    };
  } catch {
    return { currentLevel: null, nextLevel: null };
  }
});

import { MFA_REQUIRED_CODE } from "@/lib/security/mfaError";

/**
 * Enforces step-up MFA (AAL2) on sensitive server actions whenever the signed-in
 * user has a verified MFA factor enrolled.
 */
export async function requireStepUpMfaIfEnrolled(): Promise<{
  ok: boolean;
  code?: typeof MFA_REQUIRED_CODE;
  currentLevel?: string | null;
  nextLevel?: string | null;
  errorHi?: string;
  errorEn?: string;
}> {
  const { currentLevel, nextLevel } = await getAuthAssuranceLevel();
  if (nextLevel === "aal2" && currentLevel !== "aal2") {
    return {
      ok: false,
      code: MFA_REQUIRED_CODE,
      currentLevel,
      nextLevel,
      errorHi:
        "यह संवेदनशील कार्रवाई करने से पहले कृपया अपना टू-फैक्टर ऑथेंटिकेशन (MFA / AAL2) सत्यापित करें।",
      errorEn:
        "Please verify your two-factor authentication (MFA / AAL2) before completing this sensitive action.",
    };
  }
  return { ok: true, currentLevel, nextLevel };
}

