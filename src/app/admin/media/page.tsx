import React from "react";
import { hasAnyRole } from "@/lib/rbacService";
import { getMediaAssets } from "@/lib/actions/mediaLibraryActions";
import MediaLibraryClient from "@/components/admin/media/MediaLibraryClient";

export const dynamic = "force-dynamic";

export default async function AdminMediaLibraryPage() {
  const [initialData, canDelete] = await Promise.all([
    getMediaAssets({ page: 1, pageSize: 24, type: "all" }),
    hasAnyRole(["founder", "admin"]),
  ]);
  return <MediaLibraryClient initialData={initialData} canDelete={canDelete} />;
}
