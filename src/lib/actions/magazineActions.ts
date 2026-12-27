"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, hasPermission } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import { revalidatePath } from "next/cache";
import { notifyMagazineCreated, notifyMagazinePublished, notifyMagazineArchived } from "@/lib/notificationService";
import type { MagazineIssueInput } from "@/types/content";

export async function createMagazineIssue(data: MagazineIssueInput) {
  const user = await getCurrentUser();
  const userId = user?.id;
  
  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges to create magazine issue");

  const status = data.status || 'draft';
  const publishedAt = status === 'published' ? new Date().toISOString() : null;

  const insertPayload: any = {
    title: data.title,
    slug: data.slug,
    volume: data.volume ?? 1,
    issue_number: data.issue_number ?? 1,
    publication_date: data.publication_date || null,
    cover_image: data.cover_image_url || null,
    cover_image_url: data.cover_image_url || null,
    pdf_source_url: data.pdf_url || null,
    pdf_url: data.pdf_url || null,
    pdf_size: data.pdf_size || null,
    page_count: data.page_count ?? 0,
    editorial_note: data.editorial_note || null,
    status,
    meta_title: data.meta_title || null,
    meta_description: data.meta_description || null,
    meta_keywords: data.meta_keywords || null,
    published_at: publishedAt,
    created_by: userId,
    updated_by: userId
  };

  const { data: issue, error } = await supabaseAdmin
    .from('magazine_issues')
    .insert(insertPayload)
    .select()
    .single();

  if (error) {
    console.error("createMagazineIssue Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}${error.details ? ` (${error.details})` : ''}`);
  }

  await logGovernanceAction("CREATE_MAGAZINE_ISSUE", "magazine_issues", issue.id, { title: issue.title });
  notifyMagazineCreated(issue.id, issue.title).catch(() => {});
  revalidatePath('/admin/magazine');
  
  return issue;
}

export async function updateMagazineIssue(id: string, data: Partial<MagazineIssueInput>) {
  const user = await getCurrentUser();
  const userId = user?.id;

  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges to update magazine issue");

  const updatePayload: any = {
    ...data,
    updated_at: new Date().toISOString(),
    updated_by: userId
  };

  if (data.cover_image_url !== undefined) {
    updatePayload.cover_image = data.cover_image_url;
  }
  if (data.pdf_url !== undefined) {
    updatePayload.pdf_source_url = data.pdf_url;
  }
  if (data.status === 'published') {
    updatePayload.published_at = new Date().toISOString();
  }

  const { data: issue, error } = await supabaseAdmin
    .from('magazine_issues')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error("updateMagazineIssue Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}${error.details ? ` (${error.details})` : ''}`);
  }

  await logGovernanceAction("UPDATE_MAGAZINE_ISSUE", "magazine_issues", id, { title: issue.title });
  if (data.status === 'published') {
    notifyMagazinePublished(id, issue.title).catch(() => {});
  } else if (data.status === 'archived') {
    notifyMagazineArchived(id, issue.title).catch(() => {});
  }

  revalidatePath('/admin/magazine');
  revalidatePath(`/admin/magazine/builder/${id}`);
  revalidatePath(`/admin/magazine/edit/${id}`);

  return issue;
}

export async function deleteMagazineIssue(id: string) {
  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges to delete magazine issue");

  const { error } = await supabaseAdmin.from('magazine_issues').delete().eq('id', id);

  if (error) {
    console.error("deleteMagazineIssue Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }

  await logGovernanceAction("DELETE_MAGAZINE_ISSUE", "magazine_issues", id, {});
  revalidatePath('/admin/magazine');
  return true;
}

export async function getMagazineIssues() {
  const { data, error } = await supabaseAdmin.from('magazine_issues').select('*').order('created_at', { ascending: false });
  if (error) {
    console.error("getMagazineIssues Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }
  return data;
}

export async function getMagazineIssueById(id: string) {
  const { data, error } = await supabaseAdmin
    .from('magazine_issues')
    .select(`
      *,
      sections:magazine_sections(*),
      articles:magazine_issue_articles(
        *,
        article:articles(id, title_hi, slug, status, profiles(id, name, avatar_url, social_links))
      )
    `)
    .eq('id', id)
    .single();

  if (error) {
    console.error("getMagazineIssueById Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }
  return data;
}

export async function addSectionToIssue(issue_id: string, title: string) {
  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges");
  
  const { data, error } = await supabaseAdmin.from('magazine_sections').insert({ issue_id, title }).select().single();
  if (error) {
    console.error("addSectionToIssue Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }
  
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return data;
}

export async function addArticleToIssue(issue_id: string, article_id: string, section_id?: string) {
  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges");
  
  const user = await getCurrentUser();

  const { error } = await supabaseAdmin.from('magazine_issue_articles').insert({
    issue_id,
    article_id,
    section_id,
    added_by: user?.id
  });

  if (error) {
    console.error("addArticleToIssue Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }

  await logGovernanceAction("MAGAZINE_ARTICLE_ADDED", "magazine_issues", issue_id, { article_id, section_id });
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return true;
}

export async function updateIssueStatus(issue_id: string, status: string) {
  if (!await hasPermission("manage_system")) throw new Error("Forbidden: Insufficient privileges");
  
  const payload: any = { status };
  if (status === 'published') {
    payload.published_at = new Date().toISOString();
  }

  const { error } = await supabaseAdmin.from('magazine_issues').update(payload).eq('id', issue_id);
  if (error) {
    console.error("updateIssueStatus Error:", error);
    throw new Error(`Supabase Error [${error.code}]: ${error.message}`);
  }

  await logGovernanceAction("UPDATE_MAGAZINE_STATUS", "magazine_issues", issue_id, { status });

  // Fetch issue title for notification
  const { data: issueRow } = await supabaseAdmin.from('magazine_issues').select('title').eq('id', issue_id).single();
  const issueTitle = issueRow?.title ?? issue_id;

  if (status === 'published') {
    notifyMagazinePublished(issue_id, issueTitle).catch(() => {});
  } else if (status === 'archived') {
    notifyMagazineArchived(issue_id, issueTitle).catch(() => {});
  }

  revalidatePath('/admin/magazine');
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  
  return true;
}
