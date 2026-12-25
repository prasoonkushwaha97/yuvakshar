"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";

export async function getAuditLogsForUser(userId: string) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access audit logs");
  }
  if (!isUuid(userId)) {
    return [];
  }

  const { data, error } = await supabaseAdmin
    .from("role_assignment_logs")
    .select("id, action, notes, performed_at, roles(id, name, slug), performed_by_user:performed_by(id)")
    .eq("user_id", userId)
    .order("performed_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("getAuditLogsForUser error:", error.code || error.message);
    return [];
  }

  return data || [];
}

export async function getGlobalAuditLogs() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access audit logs");
  }

  const { data, error } = await supabaseAdmin
    .from("role_assignment_logs")
    .select("id, action, notes, performed_at, roles(id, name, slug), target_user:user_id, performed_by_user:performed_by")
    .order("performed_at", { ascending: false })
    .limit(500);

  if (error || !data) {
    console.error("getGlobalAuditLogs error:", error?.code || error?.message);
    return [];
  }

  const userIds = new Set<string>();
  for (const log of data) {
    if (typeof log.target_user === "string") userIds.add(log.target_user);
    if (typeof log.performed_by_user === "string") userIds.add(log.performed_by_user);
  }

  const usersMap: Record<string, { email: string; username: string; name: string }> = {};

  if (userIds.size > 0) {
    const { data: profilesData } = await supabaseAdmin
      .from("profiles")
      .select("id, name, username")
      .in("id", Array.from(userIds));

    for (const p of profilesData || []) {
      usersMap[p.id] = {
        email: "",
        username: p.username || "unknown",
        name: p.name || p.username || "Unknown User",
      };
    }

    const perPage = 200;
    let page = 1;
    while (page <= 20) {
      const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (authErr || !authData?.users?.length) break;
      for (const user of authData.users) {
        if (userIds.has(user.id)) {
          usersMap[user.id] = {
            email: user.email || "",
            username: usersMap[user.id]?.username || user.user_metadata?.username || user.email?.split("@")[0] || "unknown",
            name: usersMap[user.id]?.name || user.user_metadata?.name || user.email?.split("@")[0] || "Unknown User",
          };
        }
      }
      if (authData.users.length < perPage) break;
      page += 1;
    }
  }

  return data.map((log) => ({
    ...log,
    target_user_details: usersMap[log.target_user as unknown as string] || { name: "Unknown User", email: "", username: "unknown" },
    performed_by_details: usersMap[log.performed_by_user as unknown as string] || { name: "Unknown User", email: "", username: "unknown" },
  }));
}
