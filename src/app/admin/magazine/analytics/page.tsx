import React from "react";
import { redirect } from "next/navigation";
import { getMagazineAnalytics } from "@/lib/actions/magazineActions";
import MagazineAnalyticsClient from "@/components/magazine/MagazineAnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AdminMagazineAnalyticsPage() {
  let data;
  try {
    data = await getMagazineAnalytics({ preset: "30d" });
  } catch {
    redirect("/unauthorized");
  }

  return <MagazineAnalyticsClient initialData={data} backHref="/admin/magazine" />;
}
