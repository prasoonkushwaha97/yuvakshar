import React from "react";
import { dashboardAnalyticsService } from "@/lib/dashboardAnalyticsService";
import RoleDashboardClient from "@/components/admin/dashboard/RoleDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const data = await dashboardAnalyticsService.getDashboardStats();
  return <RoleDashboardClient data={data} />;
}
