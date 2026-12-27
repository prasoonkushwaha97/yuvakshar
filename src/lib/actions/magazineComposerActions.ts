"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, hasPermission } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import { revalidatePath } from "next/cache";
import { ComposerBlock, MagazineRevision, MagazineComment, MagazineActivity, TocItem } from "@/types/magazineComposer";

/**
 * Fetch all blocks for a given magazine issue
 * Robust Fallback: If normalized `magazine_issue_blocks` table returns an error or is unpopulated,
 * converts legacy `magazine_issue_articles` & `magazine_sections` into ComposerBlock[].
 */
export async function getIssueBlocks(issueId: string): Promise<ComposerBlock[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("magazine_issue_blocks")
      .select(`
        *,
        article:articles(
          id,
          title_hi,
          slug,
          status,
          reading_time_minutes,
          created_at,
          categories(name, slug),
          profiles!articles_author_id_fkey(id, name, avatar_url)
        )
      `)
      .eq("issue_id", issueId)
      .order("order_index", { ascending: true });

    if (!error && data && data.length > 0) {
      return data as ComposerBlock[];
    }

    // Fallback: Read magazine_issue_articles if magazine_issue_blocks is empty/missing
    const { data: issueArticles } = await supabaseAdmin
      .from("magazine_issue_articles")
      .select(`
        *,
        article:articles(
          id,
          title_hi,
          slug,
          status,
          reading_time_minutes,
          created_at,
          categories(name, slug),
          profiles!articles_author_id_fkey(id, name, avatar_url)
        )
      `)
      .eq("issue_id", issueId)
      .order("sort_order", { ascending: true });

    if (issueArticles && issueArticles.length > 0) {
      return issueArticles.map((ia: any, idx: number) => ({
        id: `block-fallback-${ia.article_id}-${idx}`,
        issue_id: issueId,
        section_id: ia.section_id || null,
        article_id: ia.article_id,
        type: "article",
        order_index: idx,
        is_visible: true,
        article: ia.article,
        settings: { title: ia.article?.title_hi || "Article" },
      }));
    }

    return [];
  } catch (err) {
    console.error("getIssueBlocks Exception:", err);
    return [];
  }
}

/**
 * Bulk save/sync blocks for an issue
 */
export async function saveIssueBlocks(issueId: string, blocks: Partial<ComposerBlock>[]): Promise<boolean> {
  try {
    if (!(await hasPermission("manage_system"))) {
      throw new Error("Forbidden: Insufficient privileges");
    }

    const user = await getCurrentUser();

    // Delete existing blocks and re-insert normalized list
    await supabaseAdmin.from("magazine_issue_blocks").delete().eq("issue_id", issueId);

    if (blocks.length > 0) {
      const payload = blocks.map((b, idx) => ({
        issue_id: issueId,
        parent_id: b.parent_id || null,
        section_id: b.section_id || null,
        article_id: b.article_id || null,
        type: b.type || "article",
        order_index: idx,
        styles: b.styles || {},
        settings: b.settings || {},
        is_visible: b.is_visible ?? true,
        x: b.x ?? 0,
        y: b.y ?? 0,
        width: b.width || null,
        height: b.height || null,
        rotation: b.rotation ?? 0,
        z_index: b.zIndex ?? 1,
        is_locked: b.isLocked ?? false,
        is_hidden: b.isHidden ?? false,
      }));

      const { error: insertError } = await supabaseAdmin
        .from("magazine_issue_blocks")
        .insert(payload);

      if (insertError) {
        console.error("saveIssueBlocks Insert Error:", insertError);
      }
    }

    // Dual Persistence: Sync blocks list into magazine_issues.builder_config as fallback backup
    await supabaseAdmin
      .from("magazine_issues")
      .update({
        builder_config: { blocks },
        updated_at: new Date().toISOString(),
      })
      .eq("id", issueId);

    await logComposerActivity(issueId, user?.id, "SAVED_BLOCKS", { blockCount: blocks.length });
    revalidatePath(`/admin/magazine/builder/${issueId}`);
    return true;
  } catch (err: any) {
    console.error("saveIssueBlocks Exception:", err);
    return false;
  }
}

/**
 * Save complete Composer Configuration (Theme, Cover Builder, TOC, Health Score, Builder Config)
 */
export async function saveComposerConfig(
  issueId: string,
  config: {
    builderConfig?: any;
    themeConfig?: any;
    coverBuilderConfig?: any;
    tocData?: TocItem[];
    healthScore?: any;
  }
) {
  try {
    if (!(await hasPermission("manage_system"))) {
      throw new Error("Forbidden: Insufficient privileges");
    }

    const user = await getCurrentUser();
    const updatePayload: any = {
      updated_at: new Date().toISOString(),
      updated_by: user?.id,
    };

    if (config.builderConfig !== undefined) updatePayload.builder_config = config.builderConfig;
    if (config.themeConfig !== undefined) updatePayload.theme_config = config.themeConfig;
    if (config.coverBuilderConfig !== undefined) updatePayload.cover_builder_config = config.coverBuilderConfig;
    if (config.tocData !== undefined) updatePayload.toc_data = config.tocData;
    if (config.healthScore !== undefined) updatePayload.health_score = config.healthScore;

    const { error } = await supabaseAdmin
      .from("magazine_issues")
      .update(updatePayload)
      .eq("id", issueId);

    if (error) {
      console.error("saveComposerConfig Error:", error);
    }

    await logComposerActivity(issueId, user?.id, "SAVED_COMPOSER_CONFIG", {});
    revalidatePath(`/admin/magazine/builder/${issueId}`);
    return true;
  } catch (err: any) {
    console.error("saveComposerConfig Exception:", err);
    return false;
  }
}

/**
 * Create a Version Snapshot / Revision
 */
export async function createComposerRevision(issueId: string, title: string, snapshotData: any, description?: string) {
  try {
    if (!(await hasPermission("manage_system"))) {
      throw new Error("Forbidden: Insufficient privileges");
    }

    const user = await getCurrentUser();

    const { data: revData } = await supabaseAdmin
      .from("magazine_issue_revisions")
      .select("version_number")
      .eq("issue_id", issueId)
      .order("version_number", { ascending: false })
      .limit(1);

    const nextVersion = revData && revData.length > 0 ? revData[0].version_number + 1 : 1;

    const { data: revision, error } = await supabaseAdmin
      .from("magazine_issue_revisions")
      .insert({
        issue_id: issueId,
        version_number: nextVersion,
        title,
        description,
        snapshot_data: snapshotData,
        created_by: user?.id,
      })
      .select()
      .single();

    if (error) {
      console.error("createComposerRevision Error:", error);
      return null;
    }

    await logComposerActivity(issueId, user?.id, "CREATED_REVISION", { version: nextVersion, title });
    return revision;
  } catch (err: any) {
    console.error("createComposerRevision Exception:", err);
    return null;
  }
}

/**
 * Fetch Revisions History for an Issue
 */
export async function getComposerRevisions(issueId: string): Promise<MagazineRevision[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("magazine_issue_revisions")
      .select("*")
      .eq("issue_id", issueId)
      .order("version_number", { ascending: false });

    if (error) {
      console.error("getComposerRevisions Error:", error);
      return [];
    }
    return (data || []) as MagazineRevision[];
  } catch (err) {
    console.error("getComposerRevisions Exception:", err);
    return [];
  }
}

/**
 * Add an Editorial Review Comment
 */
export async function addComposerComment(
  issueId: string,
  commentText: string,
  blockId?: string | null,
  role: "editor" | "proofreader" | "reviewer" = "editor"
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new Error("Unauthorized");

    const { data: comment, error } = await supabaseAdmin
      .from("magazine_issue_comments")
      .insert({
        issue_id: issueId,
        block_id: blockId || null,
        user_id: user.id,
        role,
        comment_text: commentText,
        is_resolved: false,
      })
      .select()
      .single();

    if (error) {
      console.error("addComposerComment Error:", error);
      return null;
    }

    await logComposerActivity(issueId, user.id, "ADDED_COMMENT", { commentId: comment.id });
    return comment;
  } catch (err: any) {
    console.error("addComposerComment Exception:", err);
    return null;
  }
}

/**
 * Fetch Comments for an Issue
 */
export async function getComposerComments(issueId: string): Promise<MagazineComment[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("magazine_issue_comments")
      .select("*, profiles!magazine_issue_comments_user_id_fkey(name, avatar_url)")
      .eq("issue_id", issueId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("getComposerComments Error:", error);
      return [];
    }

    return (data || []).map((c: any) => ({
      ...c,
      user_name: c.profiles?.name || "Editor",
      user_avatar: c.profiles?.avatar_url || null,
    }));
  } catch (err) {
    console.error("getComposerComments Exception:", err);
    return [];
  }
}

/**
 * Toggle Comment Resolution Status
 */
export async function resolveComposerComment(commentId: string, isResolved: boolean) {
  try {
    const { error } = await supabaseAdmin
      .from("magazine_issue_comments")
      .update({ is_resolved: isResolved, updated_at: new Date().toISOString() })
      .eq("id", commentId);

    if (error) return false;
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Fetch Chronological Activity Log
 */
export async function getComposerActivity(issueId: string): Promise<MagazineActivity[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("magazine_issue_activity")
      .select("*, profiles!magazine_issue_activity_user_id_fkey(name)")
      .eq("issue_id", issueId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("getComposerActivity Error:", error);
      return [];
    }

    return (data || []).map((a: any) => ({
      ...a,
      user_name: a.profiles?.name || "System",
    }));
  } catch (err) {
    console.error("getComposerActivity Exception:", err);
    return [];
  }
}

/**
 * Internal helper to log composer activity
 */
async function logComposerActivity(issueId: string, userId: string | undefined, actionType: string, details: any) {
  try {
    await supabaseAdmin.from("magazine_issue_activity").insert({
      issue_id: issueId,
      user_id: userId || null,
      action_type: actionType,
      details,
    });
  } catch (e) {
    // Non-blocking
  }
}

/**
 * Auto-Generate Table of Contents
 */
export async function autoGenerateTOC(issueId: string): Promise<TocItem[]> {
  try {
    const blocks = await getIssueBlocks(issueId);
    const { data: sections } = await supabaseAdmin
      .from("magazine_sections")
      .select("*")
      .eq("issue_id", issueId)
      .order("sort_order", { ascending: true });

    const toc: TocItem[] = [];
    let pageCounter = 3;

    (sections || []).forEach((sec: any) => {
      toc.push({
        id: `toc-sec-${sec.id}`,
        title: sec.title,
        type: "section",
        pageNumber: pageCounter,
        order: toc.length + 1,
        sectionId: sec.id,
      });
      pageCounter += 1;

      const sectionBlocks = blocks.filter(b => b.section_id === sec.id && b.type === "article");
      sectionBlocks.forEach(b => {
        if (b.article?.title_hi) {
          toc.push({
            id: `toc-art-${b.id}`,
            title: b.article.title_hi,
            type: "article",
            pageNumber: pageCounter,
            order: toc.length + 1,
            articleId: b.article_id || undefined,
          });
          pageCounter += b.article.reading_time_minutes ? Math.max(1, Math.ceil(b.article.reading_time_minutes / 2)) : 2;
        }
      });
    });

    return toc;
  } catch (err) {
    console.error("autoGenerateTOC Exception:", err);
    return [];
  }
}

/**
 * Save Current Issue as a Reusable Template
 */
export async function saveIssueAsTemplate(name: string, description: string, category: string, issue: any) {
  try {
    if (!(await hasPermission("manage_system"))) {
      throw new Error("Forbidden");
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

    const { data, error } = await supabaseAdmin
      .from("magazine_issue_templates")
      .insert({
        name,
        slug,
        description,
        category,
        cover_config: issue.cover_builder_config || {},
        theme_config: issue.theme_config || {},
        structure_config: issue.builder_config || {},
      })
      .select()
      .single();

    if (error) {
      console.error("saveIssueAsTemplate Error:", error);
      return null;
    }
    return data;
  } catch (err: any) {
    console.error("saveIssueAsTemplate Exception:", err);
    return null;
  }
}

/**
 * Fetch Saved Templates
 */
export async function getMagazineTemplates() {
  try {
    const { data, error } = await supabaseAdmin
      .from("magazine_issue_templates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) return [];
    return data || [];
  } catch (err) {
    return [];
  }
}
