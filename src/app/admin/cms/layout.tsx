import React from "react";
import { requireAdminRoles } from "@/lib/admin/requireAdminAccess";

export default async function AdminCmsLayout({ children }: { children: React.ReactNode }) {
  await requireAdminRoles(["founder", "admin"], "/admin/cms/settings");
  return <>{children}</>;
}
