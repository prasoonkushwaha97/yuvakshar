"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { getRoleRank } from "@/lib/security/safe";

export async function getPermissionsMatrix() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access permissions matrix");
  }

  const [
    { data: rolesData, error: rolesError },
    { data: permissionsData, error: permError },
    { data: rolePermsData, error: rpError },
  ] = await Promise.all([
    supabaseAdmin.from("roles").select("id, name, slug, description"),
    supabaseAdmin
      .from("permissions")
      .select("id, name, slug, category, description")
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
    supabaseAdmin.from("role_permissions").select("role_id, permission_id"),
  ]);

  if (rolesError || !rolesData) {
    console.error("getPermissionsMatrix: Error fetching roles:", rolesError?.code || rolesError?.message);
    return { roles: [], permissions: [], matrix: {} };
  }

  const sortedRoles = [...rolesData].sort(
    (a, b) => (getRoleRank(a.slug) ?? 999) - (getRoleRank(b.slug) ?? 999)
  );

  if (permError || !permissionsData) {
    console.error("getPermissionsMatrix: Error fetching permissions:", permError?.code || permError?.message);
    return { roles: sortedRoles, permissions: [], matrix: {} };
  }

  if (rpError || !rolePermsData) {
    console.error("getPermissionsMatrix: Error fetching role_permissions:", rpError?.code || rpError?.message);
    return { roles: sortedRoles, permissions: permissionsData, matrix: {} };
  }

  const matrix: Record<string, Record<string, boolean>> = {};
  for (const p of permissionsData) {
    matrix[p.id] = {};
    for (const r of sortedRoles) {
      matrix[p.id][r.id] = false;
    }
  }

  for (const rp of rolePermsData) {
    if (matrix[rp.permission_id]) {
      matrix[rp.permission_id][rp.role_id] = true;
    }
  }

  return {
    roles: sortedRoles,
    permissions: permissionsData,
    matrix,
  };
}
