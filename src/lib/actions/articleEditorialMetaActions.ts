"use server";

import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { EDITORIAL_CHECKLIST_ITEMS } from "@/lib/editorial/writingStudio";
import { ArticleStatus } from "@/types/content";

export interface EditorialMetaPayload {
  private_notes: string;
  checklist: Record<string, boolean>;
}

export interface EditorialMetaResult {
  ok: boolean;
  data?: EditorialMetaPayload & { updated_at?: string | null };
  error?: string;
}

const ALLOWED_CHECKLIST_KEYS = new Set(EDITORIAL_CHECKLIST_ITEMS.map((item) => item.id));
const MAX_PRIVATE_NOTES_LENGTH = 20000;
const EDITABLE_AUTHOR_STATUSES = new Set<string>([
  ArticleStatus.Draft,
  ArticleStatus.RevisionRequested,
]);

function sanitizeChecklist(raw: unknown): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const key of ALLOWED_CHECKLIST_KEYS) {
    result[key] = false;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return result;
  }
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (ALLOWED_CHECKLIST_KEYS.has(key)) {
      result[key] = Boolean(value);
    }
  }
  return result;
}

function sanitizePrivateNotes(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.slice(0, MAX_PRIVATE_NOTES_LENGTH);
}

/**
 * Reads private internal editorial notes and checklist for a single article.
 * Strictly restricted to authenticated staff (founder/admin/editor) or the article's author.
 */
export async function getEditorialMeta(articleId: string): Promise<EditorialMetaResult> {
  if (!isUuid(articleId)) {
    return { ok: false, error: "Invalid article ID." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required." };
  }

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) {
    const { data: articleRow } = await supabase
      .from("articles")
      .select("id, author_id")
      .eq("id", articleId)
      .maybeSingle();

    if (!articleRow || articleRow.author_id !== user.id) {
      return { ok: false, error: "Unauthorized." };
    }
  }

  const { data, error } = await supabase
    .from("article_editorial_meta")
    .select("private_notes, checklist, updated_at")
    .eq("article_id", articleId)
    .maybeSingle();

  if (error) {
    console.error("getEditorialMeta error:", error.code || error.message);
    return { ok: false, error: "Could not load editorial metadata." };
  }

  if (!data) {
    return {
      ok: true,
      data: {
        private_notes: "",
        checklist: sanitizeChecklist(null),
        updated_at: null,
      },
    };
  }

  return {
    ok: true,
    data: {
      private_notes: sanitizePrivateNotes(data.private_notes),
      checklist: sanitizeChecklist(data.checklist),
      updated_at: data.updated_at || null,
    },
  };
}

/**
 * Upserts private internal editorial notes and checklist for a single article.
 * Staff (founder/admin/editor) can update any article's editorial metadata;
 * authors can only update their own article while in Draft or Revision Requested status.
 */
export async function upsertEditorialMeta(
  articleId: string,
  payload: Partial<EditorialMetaPayload>
): Promise<EditorialMetaResult> {
  if (!isUuid(articleId)) {
    return { ok: false, error: "Invalid article ID." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required." };
  }

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) {
    const { data: articleRow } = await supabase
      .from("articles")
      .select("id, author_id, status")
      .eq("id", articleId)
      .maybeSingle();

    if (!articleRow || articleRow.author_id !== user.id) {
      return { ok: false, error: "Unauthorized." };
    }
    if (!EDITABLE_AUTHOR_STATUSES.has(articleRow.status)) {
      return {
        ok: false,
        error: "Editorial metadata cannot be edited while the article is locked in review or published.",
      };
    }
  }

  const cleanNotes = sanitizePrivateNotes(payload?.private_notes);
  const cleanChecklist = sanitizeChecklist(payload?.checklist);
  const updatedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("article_editorial_meta")
    .upsert(
      {
        article_id: articleId,
        private_notes: cleanNotes,
        checklist: cleanChecklist,
        updated_by: user.id,
        updated_at: updatedAt,
      },
      { onConflict: "article_id" }
    )
    .select("private_notes, checklist, updated_at")
    .single();

  if (error) {
    console.error("upsertEditorialMeta error:", error.code || error.message);
    return { ok: false, error: "Could not save editorial metadata." };
  }

  return {
    ok: true,
    data: {
      private_notes: sanitizePrivateNotes(data.private_notes),
      checklist: sanitizeChecklist(data.checklist),
      updated_at: data.updated_at || updatedAt,
    },
  };
}
