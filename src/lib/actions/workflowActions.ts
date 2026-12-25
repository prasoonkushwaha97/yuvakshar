"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";
import { ArticleStatus } from "@/types/content";
import { logGovernanceAction } from "./governanceAuditActions";

const VALID_STATUSES = new Set<string>(Object.values(ArticleStatus));

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  [ArticleStatus.Draft]: [ArticleStatus.Submitted, ArticleStatus.UnderReview],
  [ArticleStatus.Submitted]: [ArticleStatus.UnderReview, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.UnderReview]: [ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.RevisionRequested]: [ArticleStatus.Submitted, ArticleStatus.Draft],
  [ArticleStatus.Approved]: [ArticleStatus.Scheduled, ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Scheduled]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Published]: [ArticleStatus.Archived, ArticleStatus.Draft],
  [ArticleStatus.Archived]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Rejected]: [ArticleStatus.Draft],
};

export async function moveArticleStatus(article_id: string, new_status: string) {
  if (!isUuid(article_id)) throw new Error("Invalid article ID");
  if (!VALID_STATUSES.has(new_status)) throw new Error("Invalid target status");

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth
    .getUser()
    .catch(() => ({ data: { user: null }, error: { message: "Auth network error" } }));
  if (authError || !authData?.user) throw new Error("Unauthorized");

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Forbidden: Cannot move article");

  const isFounderOrAdmin = await hasAnyRole(["founder", "admin"]);
  const isFounder = await hasAnyRole(["founder"]);

  if (
    (new_status === ArticleStatus.Published ||
      new_status === ArticleStatus.Scheduled ||
      new_status === ArticleStatus.Archived) &&
    !isFounderOrAdmin
  ) {
    throw new Error("Forbidden: Only Admin or Founder can publish, schedule, or archive articles");
  }

  // Fetch old status using live column names (title, status)
  const { data: article, error: fetchError } = await supabase
    .from("articles")
    .select("status, title")
    .eq("id", article_id)
    .single();

  if (fetchError || !article) throw new Error("Article not found");

  const old_status = article.status || ArticleStatus.Draft;
  if (!isFounder) {
    const allowed = ALLOWED_TRANSITIONS[old_status] || [];
    if (!allowed.includes(new_status)) {
      throw new Error(`Invalid transition from ${old_status} to ${new_status}`);
    }
  }

  const { error: updateError } = await supabase
    .from("articles")
    .update({ status: new_status, updated_at: new Date().toISOString() })
    .eq("id", article_id);

  if (updateError) throw updateError;

  await logGovernanceAction("WORKFLOW_TRANSITION", "articles", article_id, {
    title: article.title,
    transition: `${old_status} -> ${new_status}`,
  });

  revalidatePath("/admin/articles");
  invalidateArticleCaches();
  return true;
}
