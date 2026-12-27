import React from "react";
import { requireAdminRoles } from "@/lib/admin/requireAdminAccess";

export default async function AdminCommunityLayout({ children }: { children: React.ReactNode }) {
  await requireAdminRoles(["founder", "admin"], "/admin/community");
  return <>{children}</>;
}
