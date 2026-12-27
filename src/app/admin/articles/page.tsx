import React from "react";
import { getEditorialDeskData } from "@/lib/actions/workflowActions";
import EditorialDeskClient from "@/components/admin/editorial/EditorialDeskClient";

export const dynamic = "force-dynamic";

export default async function ArticlesPage(props: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const sp = await props.searchParams;
  const data = await getEditorialDeskData({
    status: sp.status,
    search: sp.search,
  });
  return (
    <EditorialDeskClient
      defaultView="list"
      initialStatus={sp.status || "all"}
      initialSearch={sp.search || ""}
      initialArticles={data.articles}
      categories={data.categories}
      authors={data.authors}
      canPublishDirect={data.canPublishDirect}
      canDelete={data.canDelete}
    />
  );
}
