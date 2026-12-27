import React from "react";
import { redirect } from "next/navigation";
import {
  getAllMagazineEditionsForManagement,
  getMagazineDelegationState,
} from "@/lib/actions/magazineActions";
import MagazineManagementClient from "@/components/magazine/MagazineManagementClient";
import MagazineDelegationPanel from "@/components/magazine/MagazineDelegationPanel";

export const dynamic = "force-dynamic";

export default async function AdminMagazinePage() {
  let data;
  try {
    data = await getAllMagazineEditionsForManagement();
  } catch {
    redirect("/unauthorized");
  }

  const delegation = data.canDelete
    ? await getMagazineDelegationState().catch(() => null)
    : null;

  return (
    <div className="space-y-5">
      {delegation && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <MagazineDelegationPanel
            initialDelegatedEditorId={delegation.delegatedEditorId}
            initialReason={delegation.reason}
            activeEditors={delegation.activeEditors}
          />
        </div>
      )}
      <MagazineManagementClient
        initialEditions={data.editions}
        canPublish={data.canPublish}
        canDelete={data.canDelete}
        storage={data.storage}
        logs={data.logs}
        analyticsHref="/admin/magazine/analytics"
      />
    </div>
  );
}
