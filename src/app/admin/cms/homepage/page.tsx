import React from "react";
import { getHomepageCmsOverview } from "@/lib/actions/cmsWebsiteActions";
import { getCachedPublicCategories } from "@/lib/queries/publicContent";
import HomepageCmsClient from "@/components/admin/cms/HomepageCmsClient";

export const dynamic = "force-dynamic";

export default async function AdminHomepageCmsPage() {
  const [{ sections, layouts }, categories] = await Promise.all([
    getHomepageCmsOverview(),
    getCachedPublicCategories(),
  ]);
  return (
    <HomepageCmsClient
      initialSections={sections}
      layouts={layouts}
      categories={categories.map((c: any) => ({ id: String(c.id), name: String(c.name) }))}
    />
  );
}
