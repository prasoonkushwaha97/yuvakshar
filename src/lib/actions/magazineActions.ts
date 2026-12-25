"use server";

import { revalidatePath } from "next/cache";
import { invalidatePublicContent } from "@/lib/cache/revalidatePublic";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole, hasPermission } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";
import { notifyMagazineCreated, notifyMagazinePublished, notifyMagazineArchived } from "@/lib/notificationService";

const ALLOWED_ISSUE_STATUSES = new Set(["draft", "published", "archived", "Draft", "Published", "Archived"]);

export async function createMagazineIssue(data: { title: string; slug: string; volume: number; issue_number: number }) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const title = typeof data?.title === "string" ? data.title.trim().slice(0, 200) : "";
  const slug = typeof data?.slug === "string" ? data.slug.trim().slice(0, 200) : "";
  const volume = Math.max(1, Math.floor(Number(data?.volume) || 1));
  const issue_number = Math.max(1, Math.floor(Number(data?.issue_number) || 1));
  if (!title || !slug) throw new Error("Title and slug are required");

  const { data: issue, error } = await supabase
    .from("magazine_issues")
    .insert({
      title,
      slug,
      volume,
      issue_number,
      status: "draft",
      created_by: userId,
      updated_by: userId,
    })
    .select()
    .single();

  if (error) throw error;

  await logGovernanceAction("CREATE_MAGAZINE_ISSUE", "magazine_issues", issue.id, { title: issue.title });
  notifyMagazineCreated(issue.id, issue.title).catch(() => {});
  revalidatePath("/admin/magazine");
  invalidatePublicContent(["magazines"], ["/magazine", "/sitemap.xml"]);

  return issue;
}

export async function getMagazineIssues() {
  const supabase = await createClient();
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);

  let query = supabase
    .from("magazine_issues")
    .select("id, title, slug, cover_image, volume, issue_number, month, year, editorial_note, status, published_at, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (!isStaff) {
    query = query.in("status", ["published", "Published"]);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getMagazineIssueById(id: string) {
  if (!isUuid(id)) throw new Error("Invalid magazine issue ID");
  const supabase = await createClient();
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);

  let query = supabase
    .from("magazine_issues")
    .select(
      `
      id, title, slug, cover_image, volume, issue_number, month, year, editorial_note, status, published_at, created_at, updated_at,
      sections:magazine_sections(*),
      articles:magazine_issue_articles(
        *,
        article:articles(id, title, slug, status, profiles!articles_author_id_fkey(id, name, avatar_url, username))
      )
    `
    )
    .eq("id", id);

  if (!isStaff) {
    query = query.in("status", ["published", "Published"]);
  }

  const { data, error } = await query.single();
  if (error) throw error;
  return data;
}

export async function addSectionToIssue(issue_id: string, title: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id)) throw new Error("Invalid issue ID");
  const cleanTitle = typeof title === "string" ? title.trim().slice(0, 150) : "";
  if (!cleanTitle) throw new Error("Section title is required");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("magazine_sections")
    .insert({ issue_id, title: cleanTitle })
    .select()
    .single();
  if (error) throw error;

  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return data;
}

export async function addArticleToIssue(issue_id: string, article_id: string, section_id?: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id) || !isUuid(article_id)) throw new Error("Invalid ID");
  if (section_id && !isUuid(section_id)) throw new Error("Invalid section ID");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const { error } = await supabase.from("magazine_issue_articles").insert({
    issue_id,
    article_id,
    section_id: section_id || null,
    added_by: authData?.user?.id,
  });

  if (error) throw error;

  await logGovernanceAction("MAGAZINE_ARTICLE_ADDED", "magazine_issues", issue_id, { article_id, section_id });
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return true;
}

export async function updateIssueStatus(issue_id: string, status: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id)) throw new Error("Invalid issue ID");
  if (!ALLOWED_ISSUE_STATUSES.has(status)) throw new Error("Invalid issue status");

  const normalized = status.toLowerCase();
  const payload: Record<string, unknown> = { status: normalized, updated_at: new Date().toISOString() };
  if (normalized === "published") {
    payload.published_at = new Date().toISOString();
  }

  const supabase = await createClient();
  const { error } = await supabase.from("magazine_issues").update(payload).eq("id", issue_id);
  if (error) throw error;

  await logGovernanceAction("UPDATE_MAGAZINE_STATUS", "magazine_issues", issue_id, { status: normalized });

  const { data: issueRow } = await supabase.from("magazine_issues").select("title").eq("id", issue_id).single();
  const issueTitle = issueRow?.title ?? issue_id;

  if (normalized === "published") {
    notifyMagazinePublished(issue_id, issueTitle).catch(() => {});
  } else if (normalized === "archived") {
    notifyMagazineArchived(issue_id, issueTitle).catch(() => {});
  }

  revalidatePath("/admin/magazine");
  invalidatePublicContent(["magazines"], ["/magazine", "/sitemap.xml"]);
  revalidatePath(`/admin/magazine/builder/${issue_id}`);

  return true;
}
