import React from "react";
import { requireAdminRoles } from "@/lib/admin/requireAdminAccess";

export default async function AdminUsersLayout({ children }: { children: React.ReactNode }) {
  await requireAdminRoles(["founder", "admin"], "/admin/users");
  return <>{children}</>;
}
