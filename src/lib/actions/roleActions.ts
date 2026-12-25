"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, getCurrentUserRoles, hasAnyRole, type Role } from "@/lib/rbacService";
import { canManageRole, getCanonicalRoleName, getRoleRank, isUuid, normalizeRoleSlug } from "@/lib/security/safe";

type ActionResponse = {
  success: boolean;
  error?: string;
};

async function getActorHighestRole(): Promise<{ id: string; slug: string; rank: number } | null> {
  const actor = await getCurrentUser();
  if (!actor) return null;
  const roles = await getCurrentUserRoles();
  if (roles.length === 0) return null;

  let bestSlug: string | null = null;
  let bestRank = Infinity;
  for (const r of roles) {
    const rank = getRoleRank(r.slug);
    if (rank !== null && rank < bestRank) {
      bestRank = rank;
      bestSlug = normalizeRoleSlug(r.slug);
    }
  }
  if (!bestSlug || !Number.isFinite(bestRank)) return null;
  return { id: actor.id, slug: bestSlug, rank: bestRank };
}

async function canManageTargetUserProfile(actorSlug: string, targetUserId: string): Promise<{ ok: boolean; currentRole: string | null; error?: string }> {
  const { data: targetProfile, error } = await supabaseAdmin
    .from("profiles")
    .select("id, role")
    .eq("id", targetUserId)
    .single();

  if (error || !targetProfile) {
    return { ok: false, currentRole: null, error: "Target user not found." };
  }

  const targetSlug = normalizeRoleSlug(targetProfile.role);
  if (targetSlug === "founder") {
    return { ok: false, currentRole: targetProfile.role, error: "Cannot modify a Founder account." };
  }
  if (!targetSlug) {
    return { ok: false, currentRole: targetProfile.role, error: "Target user has an unrecognized role." };
  }
  if (!canManageRole(actorSlug, targetSlug)) {
    return { ok: false, currentRole: targetProfile.role, error: "Hierarchy Violation: You do not have authority to modify this user." };
  }
  return { ok: true, currentRole: targetProfile.role };
}

/**
 * Get all available canonical roles from the database.
 */
export async function getRolesList(): Promise<Role[]> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access roles list");
  }

  const { data, error } = await supabaseAdmin
    .from("roles")
    .select("id, name, slug, is_system_role");

  if (error || !data) {
    return [];
  }
  return data;
}

async function resolveRoleSlugById(roleId: string): Promise<{ id: string; slug: string; name: string } | null> {
  if (!roleId || typeof roleId !== "string") return null;
  // Support canonical role slugs directly or UUID rows from legacy `roles` table
  const directSlug = normalizeRoleSlug(roleId);
  if (directSlug) {
    const canonical = getCanonicalRoleName(directSlug);
    if (!canonical) return null;
    return { id: directSlug, slug: directSlug, name: canonical };
  }

  const { data } = await supabaseAdmin
    .from("roles")
    .select("id, slug, name")
    .eq("id", roleId)
    .maybeSingle();

  if (!data?.slug) return null;
  const slug = normalizeRoleSlug(data.slug);
  const name = getCanonicalRoleName(data.slug);
  if (!slug || !name) return null;
  return { id: data.id, slug, name };
}

/**
 * Assign a role to a user using the canonical `profiles.role` store (migration 040).
 */
export async function assignRole(targetUserId: string, roleId: string, notes?: string): Promise<ActionResponse> {
  if (!isUuid(targetUserId)) return { success: false, error: "Invalid target user ID." };

  const actor = await getActorHighestRole();
  if (!actor || !["founder", "admin"].includes(actor.slug)) {
    return { success: false, error: "Unauthenticated or unauthorized." };
  }

  if (actor.id === targetUserId) {
    return { success: false, error: "You cannot modify your own role." };
  }

  const targetRole = await resolveRoleSlugById(roleId);
  if (!targetRole) return { success: false, error: "Target role does not exist." };

  if (targetRole.slug === "founder" && actor.slug !== "founder") {
    return { success: false, error: "Only Founders can assign the Founder role." };
  }
  if (!canManageRole(actor.slug, targetRole.slug)) {
    return { success: false, error: "Hierarchy Violation: You do not have authority to grant this role." };
  }

  const targetCheck = await canManageTargetUserProfile(actor.slug, targetUserId);
  if (!targetCheck.ok) {
    return { success: false, error: targetCheck.error || "Forbidden." };
  }

  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ role: targetRole.name, updated_at: new Date().toISOString() })
    .eq("id", targetUserId);

  if (updateError) {
    return { success: false, error: "Database error assigning role." };
  }

  await supabaseAdmin.from("governance_audit_logs").insert({
    action: "role_assign",
    entity_type: "profile",
    entity_id: targetUserId,
    performed_by: actor.id,
    metadata: {
      old_role: targetCheck.currentRole,
      new_role: targetRole.name,
      notes: (notes || "Assigned via Founder Workspace").slice(0, 500),
    },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

/**
 * Remove a staff role (demote to Member) using canonical `profiles.role`.
 */
export async function removeRole(targetUserId: string, roleId: string, notes?: string): Promise<ActionResponse> {
  if (!isUuid(targetUserId)) return { success: false, error: "Invalid target user ID." };

  const actor = await getActorHighestRole();
  if (!actor || !["founder", "admin"].includes(actor.slug)) {
    return { success: false, error: "Unauthenticated or unauthorized." };
  }

  if (actor.id === targetUserId) {
    return { success: false, error: "You cannot modify your own role." };
  }

  const targetRole = await resolveRoleSlugById(roleId);
  if (!targetRole) return { success: false, error: "Target role does not exist." };

  if (targetRole.slug === "founder") {
    const { count } = await supabaseAdmin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .ilike("role", "founder");

    if (count !== null && count <= 1) {
      return { success: false, error: "Cannot remove the last remaining founder." };
    }
    return { success: false, error: "Founder accounts cannot be demoted through this action." };
  }

  const targetCheck = await canManageTargetUserProfile(actor.slug, targetUserId);
  if (!targetCheck.ok) {
    return { success: false, error: targetCheck.error || "Forbidden." };
  }

  const { error: updateError } = await supabaseAdmin
    .from("profiles")
    .update({ role: "Member", updated_at: new Date().toISOString() })
    .eq("id", targetUserId);

  if (updateError) {
    return { success: false, error: "Database error removing role." };
  }

  await supabaseAdmin.from("governance_audit_logs").insert({
    action: "role_remove",
    entity_type: "profile",
    entity_id: targetUserId,
    performed_by: actor.id,
    metadata: {
      old_role: targetCheck.currentRole,
      new_role: "Member",
      notes: (notes || "Removed via Founder Workspace").slice(0, 500),
    },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function promoteRole(targetUserId: string, newRoleId: string, _oldRoleId: string): Promise<ActionResponse> {
  return assignRole(targetUserId, newRoleId, "Role promotion");
}

export async function demoteRole(targetUserId: string, newRoleId: string, _oldRoleId: string): Promise<ActionResponse> {
  return assignRole(targetUserId, newRoleId, "Role demotion");
}
