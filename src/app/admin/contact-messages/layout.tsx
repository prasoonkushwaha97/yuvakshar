import React from "react";
import { requireAdminRoles } from "@/lib/admin/requireAdminAccess";

export default async function AdminContactLayout({ children }: { children: React.ReactNode }) {
  await requireAdminRoles(["founder", "admin"], "/admin/contact-messages");
  return <>{children}</>;
}
