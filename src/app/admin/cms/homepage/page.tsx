import React from "react";
import { getHomepageCmsOverview } from "@/lib/actions/cmsWebsiteActions";
import HomepageCmsClient from "@/components/admin/cms/HomepageCmsClient";

export const dynamic = "force-dynamic";

export default async function AdminHomepageCmsPage() {
  const { sections, layouts } = await getHomepageCmsOverview();
  return <HomepageCmsClient initialSections={sections} layouts={layouts} />;
}
