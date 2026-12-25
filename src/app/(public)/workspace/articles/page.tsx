import React from "react";
import { getUserSubmissions } from "@/lib/actions/userSubmissionActions";
import ArticlesDashboardClient from "./ArticlesDashboardClient";

export const dynamic = "force-dynamic";

export default async function UserDashboard() {
  const { submissions, error } = await getUserSubmissions();
  
  return <ArticlesDashboardClient initialSubmissions={submissions || []} error={error} />;
}
