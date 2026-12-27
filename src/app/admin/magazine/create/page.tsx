import React from "react";
import { hasPermission } from "@/lib/rbacService";
import { redirect } from "next/navigation";
import MagazineIssueForm from "@/components/founder/magazine/MagazineIssueForm";

export const dynamic = "force-dynamic";

export default async function CreateMagazineIssuePage() {
  const canAccess = await hasPermission("manage_system");
  if (!canAccess) redirect("/admin/unauthorized");

  return (
    <div className="p-6 max-w-[1200px] mx-auto">
      <MagazineIssueForm isEditing={false} />
    </div>
  );
}
