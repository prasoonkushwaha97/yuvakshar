import React from "react";
import { requireAdminRoles } from "@/lib/admin/requireAdminAccess";

export default async function AdminBannersLayout({ children }: { children: React.ReactNode }) {
  await requireAdminRoles(["founder", "admin"], "/admin/media/banners");
  return <>{children}</>;
}
