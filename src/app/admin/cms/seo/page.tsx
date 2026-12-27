import React from "react";
import { getSeoSettingsList } from "@/lib/actions/cmsWebsiteActions";
import SeoCmsClient from "@/components/admin/cms/SeoCmsClient";

export const dynamic = "force-dynamic";

export default async function AdminSeoCmsPage() {
  const items = await getSeoSettingsList();
  return <SeoCmsClient initialItems={items} />;
}
