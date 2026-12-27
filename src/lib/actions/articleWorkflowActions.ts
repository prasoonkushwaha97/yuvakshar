"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { emitUserNotification } from "@/lib/server/notificationEmitter";
import { logGovernanceAction } from "./governanceAuditActions";
import { ArticleStatus } from "@/types/content";
import { isUuid } from "@/lib/security/safe";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";

// Lifecycle: Draft -> Under Review -> Revision Requested -> Approved -> Scheduled -> Published -> Archived
export async function transitionArticleState(articleId: string, newState: ArticleStatus, notes: string = "") {
  if (!isUuid(articleId)) throw new Error("Invalid article ID.");
  const cleanNotes = typeof notes === "string" ? notes.trim().slice(0, 1000) : "";

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthenticated");
  const currentUserId = authData.user.id;

  const [isEditorAuthorized, isAdminOrFounder] = await Promise.all([
    hasAnyRole(["founder", "admin", "editor"]),
    hasAnyRole(["founder", "admin"]),
  ]);

  // Fetch current article using live schema columns (title, english_title)
  const { data: article, error: fetchError } = await supabase
    .from("articles")
    .select("id, status, author_id, title, english_title")
    .eq("id", articleId)
    .single();

  if (fetchError || !article) throw new Error("Article not found.");

  const oldState = article.status as ArticleStatus;
  let canTransition = false;

  switch (newState) {
    case ArticleStatus.UnderReview:
      canTransition =
        (oldState === ArticleStatus.Draft || oldState === ArticleStatus.RevisionRequested) &&
        (isEditorAuthorized || article.author_id === currentUserId);
      break;
    case ArticleStatus.RevisionRequested:
      canTransition =
        (oldState === ArticleStatus.Submitted ||
          oldState === ArticleStatus.UnderReview ||
          oldState === ArticleStatus.Approved) &&
        isEditorAuthorized;
      break;
    case ArticleStatus.Approved:
      canTransition =
        (oldState === ArticleStatus.Submitted || oldState === ArticleStatus.UnderReview) &&
        isEditorAuthorized;
      break;
    case ArticleStatus.Scheduled:
      canTransition = oldState === ArticleStatus.Approved && isEditorAuthorized;
      break;
    case ArticleStatus.Published:
      canTransition =
        isEditorAuthorized &&
        (oldState === ArticleStatus.Submitted ||
          oldState === ArticleStatus.UnderReview ||
          oldState === ArticleStatus.Approved ||
          oldState === ArticleStatus.Scheduled ||
          (oldState === ArticleStatus.Draft && article.author_id === currentUserId));
      break;
    case ArticleStatus.Archived:
      canTransition = isAdminOrFounder;
      break;
    default:
      throw new Error(`Invalid state transition: ${newState}`);
  }

  if (!canTransition) {
    throw new Error(`Invalid state transition from ${oldState} to ${newState} or insufficient permissions.`);
  }

  const { error: updateError } = await supabase
    .from("articles")
    .update({ status: newState, updated_at: new Date().toISOString() })
    .eq("id", articleId);

  if (updateError) throw new Error("Database error during state transition.");

  await logGovernanceAction(
    `article_${newState.toLowerCase().replace(/\s+/g, "_")}`,
    "editorial",
    articleId,
    { oldState, newState, notes: cleanNotes }
  );

  const title = article.title || article.english_title || "Your Article";
  if (article.author_id) {
    if (newState === ArticleStatus.RevisionRequested) {
      await emitUserNotification(
        article.author_id,
        "warning",
        "Revision Requested",
        `Revisions have been requested for "${title}".${cleanNotes ? ` Note: ${cleanNotes}` : ""}`,
        "medium",
        "articles",
        `/workspace/articles/submission/${articleId}`
      );
    } else if (newState === ArticleStatus.Approved) {
      await emitUserNotification(
        article.author_id,
        "success",
        "Article Approved!",
        `Your article "${title}" has been approved for publication.`,
        "medium",
        "articles",
        `/workspace/articles/submission/${articleId}`
      );
    } else if (newState === ArticleStatus.Published) {
      await emitUserNotification(
        article.author_id,
        "success",
        "Article Published!",
        `Congratulations! Your article "${title}" is now live.`,
        "high",
        "articles"
      );
    }
  }

  revalidatePath("/admin/articles");
  invalidateArticleCaches();
  return true;
}
