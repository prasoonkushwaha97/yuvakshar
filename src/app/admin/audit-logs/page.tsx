import React from "react";
import { getUnifiedAuditLogs } from "@/lib/actions/cmsAuditActions";
import AuditLogsClient from "@/components/admin/audit/AuditLogsClient";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const initialData = await getUnifiedAuditLogs({ source: "all", days: 30, page: 1, pageSize: 25 });
  return <AuditLogsClient initialData={initialData} />;
}
