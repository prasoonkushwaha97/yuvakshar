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
    <MagazineManagementClient
      initialEditions={data.editions}
      canPublish={data.canPublish}
      canDelete={data.canDelete}
      storage={data.storage}
      logs={data.logs}
      analyticsHref="/admin/magazine/analytics"
      delegationSlot={
        delegation ? (
          <MagazineDelegationPanel
            initialDelegatedEditorId={delegation.delegatedEditorId}
            initialReason={delegation.reason}
            activeEditors={delegation.activeEditors}
          />
        ) : null
      }
    />
  );
}
