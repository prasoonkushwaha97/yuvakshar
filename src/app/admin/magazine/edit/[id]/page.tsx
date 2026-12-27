import React from "react";
import { hasPermission } from "@/lib/rbacService";
import { getMagazineIssueById } from "@/lib/actions/magazineActions";
import { redirect, notFound } from "next/navigation";
import MagazineIssueForm from "@/components/founder/magazine/MagazineIssueForm";

export const dynamic = "force-dynamic";

interface EditPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditMagazineIssuePage({ params }: EditPageProps) {
  const canAccess = await hasPermission("manage_system");
  if (!canAccess) redirect("/admin/unauthorized");

  const { id } = await params;
  let issue = null;
  try {
    issue = await getMagazineIssueById(id);
  } catch (err) {
    notFound();
  }

  if (!issue) notFound();

  return (
    <div className="p-6 max-w-[1200px] mx-auto">
      <MagazineIssueForm initialData={issue} isEditing={true} />
    </div>
  );
}
