import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";

export interface ScheduledArticleRunResult {
  checked: number;
  published: string[];
  failed: Array<{ id: string; error: string }>;
}

/**
 * Shared server-side worker publishing all due articles whose status is `Scheduled`
 * and `scheduled_for <= now()`. Safe to invoke idempotently from Vercel Cron or an
 * authenticated external scheduler.
 */
export async function publishDueScheduledArticles(limit = 20): Promise<ScheduledArticleRunResult> {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const nowIso = new Date().toISOString();

  const { data: due, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, slug, scheduled_for")
    .eq("status", "Scheduled")
    .not("scheduled_for", "is", null)
    .lte("scheduled_for", nowIso)
    .limit(safeLimit);

  if (error) {
    throw new Error(error.message);
  }

  const published: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const row of due || []) {
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("articles")
      .update({ status: "Published", updated_at: nowIso })
      .eq("id", row.id)
      .eq("status", "Scheduled")
      .select("id")
      .maybeSingle();

    if (updateErr) {
      failed.push({ id: row.id, error: updateErr.message });
      continue;
    }

    if (updated?.id) {
      published.push(row.id);
      invalidateArticleCaches(row.slug);
      await supabaseAdmin.from("workflow_history").insert({
        article_id: row.id,
        old_status: "Scheduled",
        new_status: "Published",
        notes: "Published automatically by scheduled article worker",
      });
    }
  }

  return { checked: due?.length || 0, published, failed };
}
