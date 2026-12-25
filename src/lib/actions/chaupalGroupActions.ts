"use server";

import { createClient } from "@/utils/supabase/server";
import { isUuid, safeUrl } from "@/lib/security/safe";

export async function joinGroup(groupId: string) {
  if (!isUuid(groupId)) throw new Error("Invalid group ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data: group } = await supabase
    .from("chaupal_groups")
    .select("id, is_private")
    .eq("id", groupId)
    .single();
  if (!group) throw new Error("Group not found");
  if (group.is_private) {
    throw new Error("This group is private and requires an invitation.");
  }

  const { error } = await supabase.from("chaupal_group_members").insert({
    group_id: groupId,
    user_id: userId,
    role: "member",
  });

  if (error) {
    throw error;
  }
  return true;
}

export async function leaveGroup(groupId: string) {
  if (!isUuid(groupId)) throw new Error("Invalid group ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { error } = await supabase.from("chaupal_group_members").delete().match({
    group_id: groupId,
    user_id: userId,
  });

  if (error) {
    throw error;
  }
  return true;
}

export async function getGroupDetails(groupId: string) {
  if (!isUuid(groupId)) return null;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;

  const { data: group, error } = await supabase
    .from("chaupal_groups")
    .select(
      `
      id, name, description, avatar_url, is_private, created_at, owner_id,
      members:chaupal_group_members(count)
    `
    )
    .eq("id", groupId)
    .single();

  if (error || !group) {
    return null;
  }

  let isMember = false;
  if (userId) {
    const { data: membership } = await supabase
      .from("chaupal_group_members")
      .select("id")
      .eq("group_id", groupId)
      .eq("user_id", userId)
      .maybeSingle();

    if (membership) isMember = true;
  }

  if (group.is_private && !isMember && group.owner_id !== userId) {
    return null;
  }

  return {
    ...group,
    created_by: group.owner_id,
    memberCount: group.members[0]?.count || 0,
    isMember,
  };
}

export async function getRecommendedGroups(limit = 5) {
  const safeLimit = Math.min(20, Math.max(1, Math.floor(Number(limit) || 5)));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chaupal_groups")
    .select("id, name, description, avatar_url, is_private")
    .eq("is_private", false)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    return [];
  }
  return data || [];
}

export async function createGroup(
  name: string,
  description: string,
  isPrivate: boolean,
  avatarUrl?: string,
  _coverUrl?: string
) {
  const cleanName = typeof name === "string" ? name.trim().slice(0, 120) : "";
  if (!cleanName) throw new Error("Group name is required");
  const cleanDesc = typeof description === "string" ? description.trim().slice(0, 1000) : "";
  const safeAvatar = avatarUrl ? safeUrl(avatarUrl, "") || null : null;

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  // Live schema (migration 029) uses `owner_id`, NOT `created_by` or `cover_url`
  const { data: group, error } = await supabase
    .from("chaupal_groups")
    .insert({
      name: cleanName,
      description: cleanDesc,
      is_private: Boolean(isPrivate),
      avatar_url: safeAvatar,
      owner_id: userId,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  await supabase.from("chaupal_group_members").insert({
    group_id: group.id,
    user_id: userId,
    role: "admin",
  });

  return group;
}

export async function getGroups() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chaupal_groups")
    .select("id, name, description, avatar_url, is_private")
    .eq("is_private", false)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return [];
  }
  return data || [];
}

export async function checkGroupMembership(groupId: string) {
  if (!isUuid(groupId)) return false;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) return false;

  const { data } = await supabase
    .from("chaupal_group_members")
    .select("id")
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .maybeSingle();

  return !!data;
}
