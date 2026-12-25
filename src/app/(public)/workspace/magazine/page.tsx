import React from "react";
import { redirect } from "next/navigation";
import { getAllMagazineEditionsForManagement } from "@/lib/actions/magazineActions";
import MagazineManagementClient from "@/components/magazine/MagazineManagementClient";

export const dynamic = "force-dynamic";

export default async function WorkspaceMagazinePage() {
  let data;
  try {
    data = await getAllMagazineEditionsForManagement();
  } catch {
    redirect("/unauthorized");
  }

  return (
    <MagazineManagementClient
      initialEditions={data.editions}
      canPublish={data.canPublish}
      canDelete={data.canDelete}
      storage={data.storage}
      logs={data.logs}
      analyticsHref="/admin/magazine/analytics"
    />
  );
}
