import React from "react";
import { getAnalyticsCenterData } from "@/lib/actions/analyticsCenterActions";
import AnalyticsCenterClient from "@/components/admin/analytics/AnalyticsCenterClient";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const initialData = await getAnalyticsCenterData("30d");
  return <AnalyticsCenterClient initialData={initialData} />;
}
