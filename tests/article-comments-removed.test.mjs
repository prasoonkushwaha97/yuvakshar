import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Standalone article CommentSection is permanently removed from article pages", () => {
  assert.equal(
    fs.existsSync(path.resolve("src/components/articles/CommentSection.tsx")),
    false,
    "CommentSection.tsx must be deleted"
  );

  const articleContent = fs.readFileSync(path.resolve("src/components/articles/ArticleContent.tsx"), "utf8");
  assert.doesNotMatch(articleContent, /CommentSection/, "ArticleContent must not reference CommentSection");
  assert.match(articleContent, /dynamic\(/, "RelatedChaupalDiscussions must be lazy-loaded via next/dynamic");
  assert.match(articleContent, /ssr:\s*false/, "RelatedChaupalDiscussions must not block initial SSR render");
});

test("Article-to-Chaupal integration uses exact CTAs, hides zero count, and preserves login redirect", () => {
  const bridge = fs.readFileSync(
    path.resolve("src/components/chaupal/v2/RelatedChaupalDiscussions.tsx"),
    "utf8"
  );
  assert.match(bridge, /चौपाल पर चर्चा करें/);
  assert.match(bridge, /चौपाल पर चर्चाएँ देखें/);
  assert.match(bridge, /discussionCount > 0/, "Must hide discussion count when zero related discussions exist");
  assert.match(bridge, /\/login\?redirect_to=/, "Must preserve article reference across login flow");
  assert.match(bridge, /source_type=.*source_id=/, "Must link discussions using stable source identifiers");
});

test("Migration 067 scopes deletion strictly to public.comments and protects Chaupal & editorial data", () => {
  const sql = fs.readFileSync(
    path.resolve("supabase/migrations/20261229000002_067_remove_article_comments.sql"),
    "utf8"
  );
  assert.match(sql, /DELETE FROM public\.comments;/);
  assert.doesNotMatch(sql, /DELETE FROM public\.chaupal_/i);
  assert.doesNotMatch(sql, /DELETE FROM public\.editorial_comments/i);
  assert.doesNotMatch(sql, /DELETE FROM public\.articles/i);
  assert.doesNotMatch(sql, /DELETE FROM public\.profiles/i);
  assert.match(sql, /EXECUTED & VERIFIED ON PRODUCTION/);
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE ON public\.comments FROM anon, authenticated;/);
  assert.match(sql, /Standalone article comments permanently disabled/);
});
