"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  getCurrentUser,
  getCurrentUserRoles,
  hasAnyRole,
  requireStepUpMfaIfEnrolled,
} from "@/lib/rbacService";
import {
  canManageRole,
  getCanonicalRoleName,
  getRoleRank,
  isUuid,
  normalizeRoleSlug,
  sanitizePostgrestSearch,
} from "@/lib/security/safe";
import { MFA_REQUIRED_CODE, ROLE_CONFLICT_CODE } from "@/lib/security/mfaError";
import {
  notifyUserPromotedEditor,
  notifyUserPromotedAdmin,
  notifyUserSuspended,
  notifyUserRestored,
} from "@/lib/notificationService";

export type AdminUserRecord = {
  id: string;
  email: string;
  username: string;
  name: string;
  avatar_url: string;
  created_at: string;
  last_sign_in_at?: string;
  status?: string;
  roles: { id: string; name: string; slug: string }[];
  article_count?: number;
};

/**
 * Fetches all Auth users with pagination (default listUsers only returns 50).
 */
async function fetchAllAuthEmailsMap(): Promise<Map<string, string>> {
  const emailMap = new Map<string, string>();
  const perPage = 200;
  let page = 1;
  const maxPages = 20;

  while (page <= maxPages) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      emailMap.set(u.id, u.email || "");
    }
    if (data.users.length < perPage) break;
    page += 1;
  }

  return emailMap;
}

async function getActorPrimaryRole(): Promise<{ id: string; roleSlug: string } | null> {
  const actor = await getCurrentUser();
  if (!actor) return null;
  const roles = await getCurrentUserRoles();
  if (!roles.length) return null;
  return { id: actor.id, roleSlug: roles[0].slug };
}

async function writeAudit(actorId: string, action: string, targetUserId: string, details: Record<string, unknown>) {
  try {
    await supabaseAdmin.from("governance_audit_logs").insert({
      action,
      entity_type: "profile",
      entity_id: targetUserId,
      performed_by: actorId,
      metadata: details,
    });
  } catch {
    // Non-blocking audit write
  }
}

export async function checkIfCurrentUserIsFounder(): Promise<boolean> {
  return await hasAnyRole(["founder"]);
}

export async function getAdminUsersList(): Promise<AdminUserRecord[]> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return [];

  const { data: profilesData, error: profilesError } = await supabaseAdmin
    .from("profiles")
    .select("id, slug, username, name, avatar_url, created_at, status, role");

  if (profilesError || !profilesData) {
    console.error("getAdminUsersList error:", profilesError?.code || profilesError?.message);
    return [];
  }

  const staffRoles = new Set(["founder", "admin", "editor"]);
  const adminProfiles = profilesData.filter((p) => staffRoles.has((p.role ?? "").trim().toLowerCase()));

  const uniqueMap = new Map<string, (typeof adminProfiles)[number]>();
  for (const p of adminProfiles) {
    if (!uniqueMap.has(p.id)) uniqueMap.set(p.id, p);
  }

  const emailMap = await fetchAllAuthEmailsMap();

  return Array.from(uniqueMap.values()).map((user) => {
    const email = emailMap.get(user.id) || "";
    const normalizedRole = normalizeRoleSlug(user.role) || "member";
    const canonicalName = getCanonicalRoleName(user.role) || user.role;

    return {
      id: user.id,
      email,
      username: user.username || user.slug || (email ? email.split("@")[0] : "user"),
      name: user.name || "User",
      avatar_url: user.avatar_url || "",
      created_at: user.created_at,
      status: user.status || "active",
      roles: [{ id: normalizedRole, name: canonicalName, slug: normalizedRole }],
    };
  });
}

export async function changeEditorialRole(
  userId: string,
  newRole: string,
  expectedCurrentRole?: string
): Promise<{
  success: boolean;
  code?: typeof MFA_REQUIRED_CODE | typeof ROLE_CONFLICT_CODE;
  error?: string;
  errorEn?: string;
}> {
  const actor = await getActorPrimaryRole();
  if (!actor || !["founder", "admin"].includes(actor.roleSlug)) {
    return { success: false, error: "भूमिका बदलने का अधिकार नहीं है।", errorEn: "Unauthorized to change roles." };
  }
  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) {
    return {
      success: false,
      code: MFA_REQUIRED_CODE,
      error: mfa.errorHi || "कृपया टू-फैक्टर ऑथेंटिकेशन (MFA) सत्यापित करें।",
      errorEn: mfa.errorEn || "Please verify your two-factor authentication (MFA) before continuing.",
    };
  }
  if (!isUuid(userId)) {
    return { success: false, error: "अमान्य उपयोगकर्ता ID।", errorEn: "Invalid user ID." };
  }
  if (actor.id === userId) {
    return { success: false, error: "आप अपनी स्वयं की भूमिका नहीं बदल सकते।", errorEn: "You cannot modify your own role." };
  }

  // Strictly normalize and allowlist target role (prevents 'Founder' case-bypass)
  const targetRoleSlug = normalizeRoleSlug(newRole);
  const canonicalTargetRole = getCanonicalRoleName(newRole);
  if (!targetRoleSlug || !canonicalTargetRole) {
    return { success: false, error: "अमान्य भूमिका निर्दिष्ट की गई है।", errorEn: "Invalid role specified." };
  }

  // Only Founder can assign Founder role
  if (targetRoleSlug === "founder" && actor.roleSlug !== "founder") {
    return { success: false, error: "केवल संस्थापक (Founder) ही यह भूमिका सौंप सकते हैं।", errorEn: "Only Founders can assign the Founder role." };
  }

  // Admins cannot promote peers to Admin (only Founder can assign Admin)
  if (!canManageRole(actor.roleSlug, targetRoleSlug) && actor.roleSlug !== "founder") {
    return { success: false, error: "आप समान या उच्च भूमिका नहीं सौंप सकते।", errorEn: "Hierarchy violation: cannot assign an equal or higher role." };
  }

  const { data: targetProfile, error: fetchError } = await supabaseAdmin
    .from("profiles")
    .select("id, name, role")
    .eq("id", userId)
    .single();

  if (fetchError || !targetProfile) {
    return { success: false, error: "लक्षित उपयोगकर्ता नहीं मिला।", errorEn: "Target user not found." };
  }

  const currentTargetSlug = normalizeRoleSlug(targetProfile.role);
  if (currentTargetSlug === "founder") {
    return { success: false, error: "संस्थापक (Founder) की भूमिका नहीं बदली जा सकती।", errorEn: "Cannot change the role of a Founder." };
  }

  // Guard against stale role changes while the MFA dialog was open
  if (expectedCurrentRole) {
    const expectedSlug = normalizeRoleSlug(expectedCurrentRole);
    if (expectedSlug && currentTargetSlug && expectedSlug !== currentTargetSlug) {
      return {
        success: false,
        code: ROLE_CONFLICT_CODE,
        error: "सत्यापन के दौरान इस उपयोगकर्ता की भूमिका बदल गई है। कृपया पृष्ठ रीफ़्रेश कर पुनः पुष्टि करें।",
        errorEn: "This user's role changed during verification. Please refresh and confirm again.",
      };
    }
  }

  if (currentTargetSlug && !canManageRole(actor.roleSlug, currentTargetSlug)) {
    return { success: false, error: "आप समान या उच्च पद वाले उपयोगकर्ता को संशोधित नहीं कर सकते।", errorEn: "Hierarchy violation: cannot modify an equal or higher ranked user." };
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ role: canonicalTargetRole, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id, role")
    .maybeSingle();

  if (updateError || !updated) {
    return { success: false, error: updateError?.message || "Failed to update user role." };
  }

  await writeAudit(actor.id, "role_change", userId, {
    old_role: targetProfile.role,
    new_role: canonicalTargetRole,
  });

  if (targetRoleSlug === "editor") {
    notifyUserPromotedEditor(userId, targetProfile.name ?? userId).catch(() => {});
  } else if (targetRoleSlug === "admin") {
    notifyUserPromotedAdmin(userId, targetProfile.name ?? userId).catch(() => {});
  }

  revalidatePath("/admin/users");
  return { success: true };
}

export async function promoteUserToEditor(
  userId: string,
  expectedCurrentRole?: string
): Promise<{ success: boolean; code?: typeof MFA_REQUIRED_CODE | typeof ROLE_CONFLICT_CODE; error?: string; errorEn?: string }> {
  return changeEditorialRole(userId, "Editor", expectedCurrentRole);
}

export async function promoteUserToAdmin(
  userId: string,
  expectedCurrentRole?: string
): Promise<{ success: boolean; code?: typeof MFA_REQUIRED_CODE | typeof ROLE_CONFLICT_CODE; error?: string; errorEn?: string }> {
  return changeEditorialRole(userId, "Admin", expectedCurrentRole);
}

export async function removeEditorialRole(
  userId: string,
  expectedCurrentRole?: string
): Promise<{ success: boolean; code?: typeof MFA_REQUIRED_CODE | typeof ROLE_CONFLICT_CODE; error?: string; errorEn?: string }> {
  return changeEditorialRole(userId, "Member", expectedCurrentRole);
}

export async function suspendUser(
  userId: string
): Promise<{ success: boolean; code?: typeof MFA_REQUIRED_CODE; error?: string; errorEn?: string }> {
  const actor = await getActorPrimaryRole();
  if (!actor || !["founder", "admin"].includes(actor.roleSlug)) {
    return { success: false, error: "अनधिकृत कार्रवाई।", errorEn: "Unauthorized" };
  }
  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) {
    return {
      success: false,
      code: MFA_REQUIRED_CODE,
      error: mfa.errorHi || "कृपया टू-फैक्टर ऑथेंटिकेशन (MFA) सत्यापित करें।",
      errorEn: mfa.errorEn || "Please verify your two-factor authentication (MFA) before continuing.",
    };
  }
  if (!isUuid(userId)) return { success: false, error: "Invalid user ID." };
  if (actor.id === userId) return { success: false, error: "Cannot suspend your own account." };

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("name, role")
    .eq("id", userId)
    .single();

  if (!targetProfile) return { success: false, error: "User not found." };

  const targetSlug = normalizeRoleSlug(targetProfile.role);
  if (targetSlug === "founder") {
    return { success: false, error: "Cannot suspend a Founder account." };
  }
  if (targetSlug && !canManageRole(actor.roleSlug, targetSlug)) {
    return { success: false, error: "Hierarchy violation: cannot suspend an equal or higher ranked account." };
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { ban_duration: "87600h" });
  if (error) return { success: false, error: "Failed to suspend user" };

  await supabaseAdmin.from("profiles").update({ status: "suspended", updated_at: new Date().toISOString() }).eq("id", userId);
  await writeAudit(actor.id, "user_suspend", userId, { target_role: targetProfile.role });

  notifyUserSuspended(userId, targetProfile.name ?? userId).catch(() => {});
  revalidatePath("/admin/users");
  return { success: true };
}

export async function activateUser(userId: string): Promise<{ success: boolean; error?: string }> {
  const actor = await getActorPrimaryRole();
  if (!actor || !["founder", "admin"].includes(actor.roleSlug)) {
    return { success: false, error: "Unauthorized" };
  }
  if (!isUuid(userId)) return { success: false, error: "Invalid user ID." };

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("name, role")
    .eq("id", userId)
    .single();

  if (!targetProfile) return { success: false, error: "User not found." };

  const targetSlug = normalizeRoleSlug(targetProfile.role);
  if (targetSlug && targetSlug !== "founder" && !canManageRole(actor.roleSlug, targetSlug)) {
    return { success: false, error: "Hierarchy violation." };
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (error) return { success: false, error: "Failed to activate user" };

  await supabaseAdmin.from("profiles").update({ status: "active", updated_at: new Date().toISOString() }).eq("id", userId);
  await writeAudit(actor.id, "user_activate", userId, { target_role: targetProfile.role });

  notifyUserRestored(userId, targetProfile.name ?? userId).catch(() => {});
  revalidatePath("/admin/users");
  return { success: true };
}

export async function deleteUser(userId: string): Promise<{ success: boolean; error?: string }> {
  const actor = await getActorPrimaryRole();
  if (!actor || actor.roleSlug !== "founder") {
    return { success: false, error: "Only founders can delete users" };
  }
  if (!isUuid(userId)) return { success: false, error: "Invalid user ID." };
  if (actor.id === userId) return { success: false, error: "Cannot delete your own account." };

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (targetProfile?.role?.toLowerCase() === "founder") {
    return { success: false, error: "Cannot delete a Founder account." };
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) return { success: false, error: "Failed to delete user" };

  await writeAudit(actor.id, "user_delete", userId, { deleted_role: targetProfile?.role || "unknown" });
  revalidatePath("/admin/users");
  return { success: true };
}

export async function resetStaffPassword(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const actor = await getActorPrimaryRole();
  if (!actor || !["founder", "admin"].includes(actor.roleSlug)) {
    return { success: false, error: "Unauthorized to reset password" };
  }
  if (!isUuid(userId)) return { success: false, error: "Invalid user ID." };
  if (typeof newPassword !== "string" || newPassword.length < 10 || newPassword.length > 128) {
    return { success: false, error: "Password must be between 10 and 128 characters." };
  }

  const { data: targetProfile } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (!targetProfile) return { success: false, error: "User not found." };

  const actorRank = getRoleRank(actor.roleSlug);
  const targetRank = getRoleRank(targetProfile.role);
  if (actorRank === null || targetRank === null) {
    return { success: false, error: "Cannot reset password for unknown role." };
  }
  if (actor.id !== userId && actorRank >= targetRank) {
    return { success: false, error: "Hierarchy violation: cannot reset password for an equal or higher ranked account." };
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: newPassword });
  if (error) return { success: false, error: "Failed to reset password" };

  await writeAudit(actor.id, "password_reset", userId, { target_role: targetProfile.role });
  return { success: true };
}

export async function getCommunityUsersList({
  page = 1,
  perPage = 20,
  search = "",
  statusFilter = "All",
  sort = "newest",
}: {
  page?: number;
  perPage?: number;
  search?: string;
  statusFilter?: string;
  sort?: string;
}) {
  const actor = await getActorPrimaryRole();
  if (!actor || !["founder", "admin", "editor"].includes(actor.roleSlug)) {
    return { data: [], count: 0 };
  }

  const canSeeEmails = actor.roleSlug === "founder" || actor.roleSlug === "admin";
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safePerPage = Math.min(100, Math.max(1, Math.floor(Number(perPage) || 20)));
  const cleanSearch = sanitizePostgrestSearch(search, 100);

  const staffRoles = new Set(["founder", "admin", "editor"]);
  const { data: staffProfiles } = await supabaseAdmin
    .from("profiles")
    .select("id, role")
    .in("role", ["Founder", "Admin", "Editor", "founder", "admin", "editor"]);

  const staffIds = (staffProfiles || [])
    .filter((p) => staffRoles.has((p.role ?? "").trim().toLowerCase()) && isUuid(p.id))
    .map((p) => p.id);

  let emailMap = new Map<string, string>();
  const userIdsMatchingEmail: string[] = [];
  if (canSeeEmails) {
    emailMap = await fetchAllAuthEmailsMap();
    if (cleanSearch) {
      const lowerSearch = cleanSearch.toLowerCase();
      for (const [id, email] of emailMap.entries()) {
        if (email.toLowerCase().includes(lowerSearch) && isUuid(id)) {
          userIdsMatchingEmail.push(id);
        }
      }
    }
  }

  let query = supabaseAdmin
    .from("profiles")
    .select("id, slug, username, name, avatar_url, status, created_at", { count: "exact" });

  if (staffIds.length > 0) {
    query = query.not("id", "in", `(${staffIds.join(",")})`);
  }

  if (cleanSearch) {
    const s = `%${cleanSearch}%`;
    if (userIdsMatchingEmail.length > 0 && userIdsMatchingEmail.length <= 50) {
      query = query.or(`name.ilike.${s},slug.ilike.${s},username.ilike.${s},id.in.(${userIdsMatchingEmail.join(",")})`);
    } else {
      query = query.or(`name.ilike.${s},slug.ilike.${s},username.ilike.${s}`);
    }
  }

  if (statusFilter !== "All") {
    const allowedStatuses = new Set(["active", "suspended", "deactivated", "pending"]);
    const normalizedStatus = statusFilter.trim().toLowerCase();
    if (allowedStatuses.has(normalizedStatus)) {
      query = query.eq("status", normalizedStatus);
    }
  }

  query = query.order("created_at", { ascending: sort === "oldest" });

  const start = (safePage - 1) * safePerPage;
  const end = start + safePerPage - 1;
  query = query.range(start, end);

  const { data, count, error } = await query;

  if (error) {
    console.error("getCommunityUsersList error:", error.code || error.message);
    return { data: [], count: 0 };
  }

  const mappedData = (data || []).map((user) => ({
    ...user,
    email: canSeeEmails ? emailMap.get(user.id) || "" : "",
    username: user.username || user.slug || (user.name ? user.name.replace(/\s+/g, "").toLowerCase() : "user"),
    roles: [],
  }));

  return {
    data: mappedData,
    count: count || 0,
  };
}
