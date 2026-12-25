"use server";

import crypto from "crypto";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { emitUserNotification } from "@/lib/server/notificationEmitter";
import { isUuid } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";

/**
 * NOTE: The legacy `communities`, `community_settings`, and `community_members` tables
 * were dropped in migration 029_chaupal_redesign.sql. This module is retained only for
 * backward compatibility and hardened to use the server client and strict auth checks.
 */

export async function hasCommunityRole(communityId: string, allowedRoles: string[]) {
  if (!isUuid(communityId)) return false;
  const isPlatformAdmin = await hasAnyRole(["founder", "admin"]);
  if (isPlatformAdmin) return true;

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) return false;

  const { data } = await supabase
    .from("community_members")
    .select("role")
    .eq("community_id", communityId)
    .eq("user_id", authData.user.id)
    .single();

  if (!data) return false;
  return allowedRoles.includes(data.role);
}

export async function isCommunityOwner(communityId: string) {
  return hasCommunityRole(communityId, ["owner"]);
}

export async function createCommunity(name: string, description: string) {
  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthorized");

  const userId = authData.user.id;
  const cleanName = typeof name === "string" ? name.trim().slice(0, 120) : "";
  if (!cleanName) throw new Error("Community name is required.");
  const slugBase = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
  const slug = slugBase || `community-${crypto.randomUUID().slice(0, 8)}`;

  const { data: community, error: commError } = await supabase
    .from("communities")
    .insert([{ name: cleanName, slug, description: String(description || "").slice(0, 1000), owner_id: userId }])
    .select("id")
    .single();

  if (commError || !community) throw new Error(`Failed to create community: ${commError?.message}`);

  await supabase.from("community_settings").insert([{ community_id: community.id }]);
  await supabase.from("community_members").insert([{ community_id: community.id, user_id: userId, role: "owner" }]);
  await logGovernanceAction("community_created", "community", community.id, { name: cleanName, slug });
  return community.id;
}

export async function joinCommunity(communityId: string) {
  if (!isUuid(communityId)) throw new Error("Invalid community ID.");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthorized");

  const userId = authData.user.id;
  const { data: existing } = await supabase
    .from("community_members")
    .select("id")
    .eq("community_id", communityId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) throw new Error("Already a member of this community");

  const { data: settings } = await supabase
    .from("community_settings")
    .select("allow_public_join, require_approval")
    .eq("community_id", communityId)
    .single();
  if (!settings?.allow_public_join) throw new Error("Community is private");
  if (settings.require_approval) throw new Error("Approval required to join");

  const { error } = await supabase.from("community_members").insert([{ community_id: communityId, user_id: userId, role: "member" }]);
  if (error) throw new Error("Failed to join community");

  await logGovernanceAction("member_joined", "community", communityId, { user_id: userId });
  return true;
}

export async function inviteMember(communityId: string, email: string, role: "admin" | "editor" | "member") {
  if (!isUuid(communityId)) throw new Error("Invalid community ID.");
  if (!["admin", "editor", "member"].includes(role)) throw new Error("Invalid role.");
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) throw new Error("Invalid email address.");

  const isAuthorized = await hasCommunityRole(communityId, ["owner", "admin"]);
  if (!isAuthorized) throw new Error("Only Owners and Moderators can invite members.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthorized");

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const { error } = await supabase.from("community_invitations").insert([
    {
      community_id: communityId,
      inviter_id: authData.user.id,
      invitee_email: cleanEmail,
      role,
      token,
      expires_at: expiresAt.toISOString(),
    },
  ]);

  if (error) throw new Error("Failed to create invitation");
  await logGovernanceAction("invitation_created", "community", communityId, { role });
  return { success: true };
}

export async function acceptInvitation(token: string) {
  if (!token || typeof token !== "string" || token.length < 16) {
    throw new Error("Invalid invitation token.");
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("You must be logged in to accept an invitation.");

  const user = authData.user;
  const { data: invite } = await supabase
    .from("community_invitations")
    .select("*")
    .eq("token", token)
    .eq("status", "pending")
    .single();

  if (!invite) throw new Error("Invalid or expired invitation");
  if (new Date(invite.expires_at) < new Date()) throw new Error("Invitation has expired");
  if (invite.invitee_email.toLowerCase() !== user.email?.toLowerCase()) {
    throw new Error("This invitation was sent to a different email address.");
  }

  // Conditionally claim invitation first to prevent TOCTOU double-accept
  const { data: claimed, error: claimErr } = await supabase
    .from("community_invitations")
    .update({ status: "accepted" })
    .eq("id", invite.id)
    .eq("status", "pending")
    .select("id")
    .single();
  if (claimErr || !claimed) throw new Error("Invitation already used.");

  const { error: insertError } = await supabase.from("community_members").insert([
    { community_id: invite.community_id, user_id: user.id, role: invite.role },
  ]);
  if (insertError) throw new Error("Failed to join community.");

  await logGovernanceAction("invitation_accepted", "community", invite.community_id, {
    user_id: user.id,
    role: invite.role,
  });
  await emitUserNotification(
    invite.inviter_id,
    "success",
    "Invitation Accepted",
    "A user has accepted your community invitation.",
    "low",
    "community"
  );
  return invite.community_id;
}

export async function removeMember(communityId: string, targetUserId: string) {
  if (!isUuid(communityId) || !isUuid(targetUserId)) throw new Error("Invalid ID.");
  const isAuthorized = await hasCommunityRole(communityId, ["owner", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized to remove members.");

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("community_members")
    .select("role")
    .eq("community_id", communityId)
    .eq("user_id", targetUserId)
    .single();
  if (!target) throw new Error("Target user is not a member");
  if (target.role === "owner") throw new Error("Community Owner cannot be removed.");

  const isActorOwner = await isCommunityOwner(communityId);
  const isPlatformAdmin = await hasAnyRole(["founder", "admin"]);
  if (!isActorOwner && !isPlatformAdmin && target.role === "admin") {
    throw new Error("Moderators cannot remove other Moderators.");
  }

  const { error } = await supabase
    .from("community_members")
    .delete()
    .eq("community_id", communityId)
    .eq("user_id", targetUserId);
  if (error) throw new Error("Failed to remove member");

  await logGovernanceAction("member_removed", "community", communityId, { target_user_id: targetUserId });
  await emitUserNotification(
    targetUserId,
    "warning",
    "Removed from Community",
    "You have been removed from the community.",
    "medium",
    "community"
  );
  return true;
}

export async function transferOwnership(communityId: string, newOwnerId: string) {
  if (!isUuid(communityId) || !isUuid(newOwnerId)) throw new Error("Invalid ID.");
  const isAuthorizedOwner = await isCommunityOwner(communityId);
  const isPlatformAdmin = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorizedOwner && !isPlatformAdmin) {
    throw new Error("Only the current Owner or Platform Admins can transfer ownership.");
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthorized");

  const { data: target } = await supabase
    .from("community_members")
    .select("id")
    .eq("community_id", communityId)
    .eq("user_id", newOwnerId)
    .single();
  if (!target) throw new Error("New owner must be an existing member of the community.");

  // Demote all existing owners to admin to prevent dual-owner state
  await supabase.from("community_members").update({ role: "admin" }).eq("community_id", communityId).eq("role", "owner");
  await supabase.from("community_members").update({ role: "owner" }).eq("community_id", communityId).eq("user_id", newOwnerId);
  await supabase.from("communities").update({ owner_id: newOwnerId }).eq("id", communityId);

  await logGovernanceAction("ownership_transferred", "community", communityId, { new_owner_id: newOwnerId });
  await emitUserNotification(
    newOwnerId,
    "info",
    "Community Ownership Transferred",
    "You are now the Owner of the community.",
    "high",
    "community"
  );
  return true;
}
