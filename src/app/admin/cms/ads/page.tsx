import React from "react";
import { redirect } from "next/navigation";
import { hasAnyRole } from "@/lib/rbacService";
import { getAdManagerV2State } from "@/lib/actions/adManagerActions";
import AdManagerV2Client from "@/components/ads/AdManagerV2Client";

export const dynamic = "force-dynamic";

export default async function AdminAdsPage() {
  const allowed = await hasAnyRole(["founder", "admin"]);
  if (!allowed) redirect("/unauthorized");

  const initialState = await getAdManagerV2State().catch(() => null);
  return <AdManagerV2Client initialState={initialState} />;
}
