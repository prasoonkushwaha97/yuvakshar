import React from "react";
import { getEditorialDeskData } from "@/lib/actions/workflowActions";
import EditorialDeskClient from "@/components/admin/editorial/EditorialDeskClient";

export const dynamic = "force-dynamic";

export default async function AdminEditorialCalendarPage() {
  const data = await getEditorialDeskData();
  return (
    <EditorialDeskClient
      defaultView="calendar"
      initialArticles={data.articles}
      categories={data.categories}
      authors={data.authors}
      canPublishDirect={data.canPublishDirect}
      canDelete={data.canDelete}
    />
  );
}
