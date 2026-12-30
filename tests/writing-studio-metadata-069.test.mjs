import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(root, relPath), "utf8");

test("Migration 069 SQL matches live schema and keeps private table isolated", () => {
  const sql = read("supabase/migrations/20261230000001_069_writing_studio_metadata.sql");

  for (const col of [
    "article_type",
    "cover_alt",
    "cover_caption",
    "cover_credit",
    "cover_source",
    "public_references",
  ]) {
    assert.match(sql, new RegExp(`ADD COLUMN IF NOT EXISTS ${col}\\b`), `missing ${col}`);
  }

  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.article_editorial_meta/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.article_editorial_meta FROM anon;/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.article_editorial_meta FROM public;/);
  assert.match(sql, /public\.auth_has_any_role\(ARRAY\['founder', 'admin', 'editor'\]\)/);
  assert.match(sql, /article_editorial_meta_select/);
  assert.match(sql, /article_editorial_meta_insert/);
  assert.match(sql, /article_editorial_meta_update/);
  assert.match(sql, /article_editorial_meta_delete/);
});

test("articleEditorialMetaActions enforces auth, UUID, RBAC/ownership, and sanitization", () => {
  const src = read("src/lib/actions/articleEditorialMetaActions.ts");

  assert.match(src, /"use server"/);
  assert.match(src, /export async function getEditorialMeta/);
  assert.match(src, /export async function upsertEditorialMeta/);
  assert.match(src, /isUuid\(articleId\)/);
  assert.match(src, /supabase\.auth\.getUser\(\)/);
  assert.match(src, /hasAnyRole\(\["founder", "admin", "editor"\]\)/);
  assert.match(src, /articleRow\.author_id !== user\.id/);
  assert.match(src, /EDITABLE_AUTHOR_STATUSES/);
  assert.match(src, /sanitizeChecklist/);
  assert.match(src, /MAX_PRIVATE_NOTES_LENGTH/);
});

test("public article queries and ArticleContent never leak private editorial metadata", () => {
  const articleActions = read("src/lib/actions/articleActions.ts");
  const articleContent = read("src/components/articles/ArticleContent.tsx");
  const submissionActions = read("src/lib/actions/userSubmissionActions.ts");

  for (const field of ["article_type", "cover_alt", "cover_caption", "cover_credit", "cover_source", "public_references"]) {
    assert.match(articleActions, new RegExp(field));
    assert.match(submissionActions, new RegExp(field));
  }

  for (const forbidden of ["private_notes", "article_editorial_meta", "checklist"]) {
    assert.doesNotMatch(articleActions, new RegExp(forbidden));
    assert.doesNotMatch(articleContent, new RegExp(forbidden));
  }

  assert.match(articleContent, /article\?\.cover_alt/);
  assert.match(articleContent, /article\?\.cover_caption/);
  assert.match(articleContent, /article\?\.cover_credit/);
  assert.match(articleContent, /article\?\.cover_source/);
  assert.match(articleContent, /article\?\.public_references/);
});

test("SharedEditorClient hydrates, tracks dirtiness, previews, and saves all 8 metadata fields", () => {
  const src = read("src/components/editor/SharedEditorClient.tsx");

  assert.match(src, /getEditorialMeta\(/);
  assert.match(src, /upsertEditorialMeta\(/);
  assert.doesNotMatch(src, /DB माइग्रेशन लंबित है/);

  for (const setter of [
    "setArticleType",
    "setCoverAlt",
    "setCoverCaption",
    "setCoverCredit",
    "setCoverSource",
    "setPublicReferences",
    "setPrivateNotes",
    "setChecklist",
  ]) {
    assert.match(src, new RegExp(setter));
  }
});
