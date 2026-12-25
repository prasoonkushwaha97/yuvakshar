"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { getRoleRank, normalizeRoleSlug } from "@/lib/security/safe";

export async function getRoleGovernanceData() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access role governance");
  }

  const [{ data: roles, error: rolesError }, { data: profilesData, error: profilesError }] = await Promise.all([
    supabaseAdmin.from("roles").select("id, name, slug, description"),
    supabaseAdmin.from("profiles").select("role"),
  ]);

  if (rolesError || !roles) {
    console.error("getRoleGovernanceData: Error fetching roles:", rolesError?.code || rolesError?.message);
    return [];
  }

  if (profilesError) {
    console.error("getRoleGovernanceData: Error fetching profile counts:", profilesError.code || profilesError.message);
  }

  const slugCounts: Record<string, number> = {};
  for (const row of profilesData || []) {
    const slug = normalizeRoleSlug(row.role);
    if (!slug) continue;
    slugCounts[slug] = (slugCounts[slug] || 0) + 1;
  }

  return roles
    .map((r) => {
      const slug = normalizeRoleSlug(r.slug || r.name);
      return {
        ...r,
        rank: getRoleRank(slug) ?? 999,
        member_count: slug ? (slugCounts[slug] || 0) : 0,
      };
    })
    .sort((a, b) => a.rank - b.rank);
}
