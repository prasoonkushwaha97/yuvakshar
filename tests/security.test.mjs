import test from "node:test";
import assert from "node:assert/strict";
import {
  CANONICAL_SITE_URL,
  safeRelativeRedirect,
  safeForwardedOrigin,
  safeUrl,
  safeEmbedUrl,
  sanitizePostgrestSearch,
  isUuid,
  filterUuids,
  escapeHtml,
  safeJsonLd,
  extractStorageObjectPath,
  normalizeRoleSlug,
  getCanonicalRoleName,
  getRoleRank,
  canManageRole,
  safeHexColor,
} from "../src/lib/security/safe.ts";

test("CANONICAL_SITE_URL uses HTTPS www domain", () => {
  assert.equal(CANONICAL_SITE_URL, "https://www.yuvakshar.tech");
});

test("safeRelativeRedirect blocks open redirects and protocol-relative URLs", () => {
  assert.equal(safeRelativeRedirect("/admin/articles"), "/admin/articles");
  assert.equal(safeRelativeRedirect("/u/author?tab=posts"), "/u/author?tab=posts");
  assert.equal(safeRelativeRedirect("https://evil.com/phish"), "/");
  assert.equal(safeRelativeRedirect("//evil.com/phish"), "/");
  assert.equal(safeRelativeRedirect("/\\evil.com"), "/");
  assert.equal(safeRelativeRedirect("javascript:alert(1)"), "/");
  assert.equal(safeRelativeRedirect(null, "/home"), "/home");
  assert.equal(safeRelativeRedirect("", "/home"), "/home");
  assert.equal(safeRelativeRedirect("relative/path"), "/");
});

test("safeForwardedOrigin only trusts allowlisted hosts", () => {
  assert.equal(
    safeForwardedOrigin("www.yuvakshar.tech", CANONICAL_SITE_URL),
    "https://www.yuvakshar.tech"
  );
  assert.equal(
    safeForwardedOrigin("yuvakshar.tech", CANONICAL_SITE_URL),
    "https://yuvakshar.tech"
  );
  assert.equal(
    safeForwardedOrigin("evil.attacker.com", CANONICAL_SITE_URL),
    CANONICAL_SITE_URL
  );
  assert.equal(
    safeForwardedOrigin("localhost:3000", CANONICAL_SITE_URL),
    "http://localhost:3000"
  );
  assert.equal(
    safeForwardedOrigin(undefined, CANONICAL_SITE_URL),
    CANONICAL_SITE_URL
  );
});

test("safeUrl allows safe schemes and relative paths while blocking javascript/data/vbscript", () => {
  assert.equal(safeUrl("https://www.yuvakshar.tech/articles/test"), "https://www.yuvakshar.tech/articles/test");
  assert.equal(safeUrl("http://example.com"), "http://example.com/");
  assert.equal(safeUrl("mailto:info@yuvakshar.tech"), "#");
  assert.equal(safeUrl("mailto:info@yuvakshar.tech", ""), "");
  assert.equal(safeUrl("/articles/hindi-news"), "/articles/hindi-news");
  assert.equal(safeUrl("javascript:alert(1)"), "#");
  assert.equal(safeUrl("JAVASCRIPT:alert(1)"), "#");
  assert.equal(safeUrl("data:text/html,<script>alert(1)</script>"), "#");
  assert.equal(safeUrl("//evil.com/x"), "#");
  assert.equal(safeUrl(null), "#");
});

test("safeEmbedUrl allows only HTTPS YouTube and Vimeo embeds", () => {
  assert.equal(
    safeEmbedUrl("https://www.youtube.com/embed/dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ"
  );
  assert.equal(
    safeEmbedUrl("https://www.youtube-nocookie.com/embed/abc123"),
    "https://www.youtube-nocookie.com/embed/abc123"
  );
  assert.equal(
    safeEmbedUrl("https://player.vimeo.com/video/123456"),
    "https://player.vimeo.com/video/123456"
  );
  assert.equal(safeEmbedUrl("http://www.youtube.com/embed/abc123"), null);
  assert.equal(safeEmbedUrl("https://evil.com/embed/abc123"), null);
  assert.equal(safeEmbedUrl("javascript:alert(1)"), null);
});

test("sanitizePostgrestSearch strips delimiters and normalizes Devanagari NFC", () => {
  assert.equal(sanitizePostgrestSearch("a,b(c)d%e_f*g"), "a b c de f g");
  assert.equal(sanitizePostgrestSearch("हिंदी समाचार"), "हिंदी समाचार".normalize("NFC"));
  assert.equal(sanitizePostgrestSearch("  test.eq.1  "), "test.eq.1");
  assert.ok(sanitizePostgrestSearch("अ".repeat(200), 50).length <= 50);
  assert.equal(sanitizePostgrestSearch(""), "");
});

test("isUuid and filterUuids reject non-UUID injection strings", () => {
  const valid = "159aabd0-1087-49c3-a2e7-4bb85924d230";
  assert.equal(isUuid(valid), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(isUuid(`${valid}),id.neq.0`), false);
  assert.deepEqual(filterUuids([valid, "bad", 123, null]), [valid]);
});

test("escapeHtml neutralizes HTML injection characters", () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;"
  );
  assert.equal(escapeHtml(null), "");
});

test("safeJsonLd prevents </script> breakout and line separator issues", () => {
  const out = safeJsonLd({ title: "</script><img src=x onerror=alert(1)>&\u2028\u2029" });
  assert.equal(out.includes("</script>"), false);
  assert.equal(out.includes("\\u003c/script\\u003e"), true);
  assert.equal(out.includes("\\u0026"), true);
  assert.equal(out.includes("\\u2028"), true);
  assert.equal(out.includes("\\u2029"), true);
});

test("extractStorageObjectPath prevents traversal and cross-host deletion", () => {
  const supa = "https://fbvffiotmlxypxmtlrsz.supabase.co";
  assert.equal(
    extractStorageObjectPath(
      `${supa}/storage/v1/object/public/articles/covers/hero.jpg`,
      "articles",
      supa
    ),
    "covers/hero.jpg"
  );
  assert.equal(
    extractStorageObjectPath(
      `${supa}/storage/v1/object/public/articles/../avatars/me.jpg`,
      "articles",
      supa
    ),
    null
  );
  assert.equal(
    extractStorageObjectPath(
      "https://evil.example/storage/v1/object/public/articles/covers/hero.jpg",
      "articles",
      supa
    ),
    null
  );
});

test("RBAC helpers enforce case-insensitive canonical hierarchy and block escalation", () => {
  assert.equal(normalizeRoleSlug("Founder"), "founder");
  assert.equal(normalizeRoleSlug("  ADMIN "), "admin");
  assert.equal(normalizeRoleSlug("Super Admin"), null);
  assert.equal(getCanonicalRoleName("editor"), "Editor");
  assert.equal(getCanonicalRoleName("unknown"), null);
  assert.equal(getRoleRank("Founder"), 0);
  assert.equal(getRoleRank("Subscriber"), 4);
  assert.equal(getRoleRank("Super Admin"), null);

  // Escalation regressions
  assert.equal(canManageRole("Admin", "Founder"), false);
  assert.equal(canManageRole("admin", "founder"), false);
  assert.equal(canManageRole("Admin", "Admin"), false);
  assert.equal(canManageRole("Editor", "Member"), false);
  assert.equal(canManageRole("Member", "Subscriber"), false);
  assert.equal(canManageRole("Admin", "Super Admin"), false);

  // Legitimate management
  assert.equal(canManageRole("Founder", "Admin"), true);
  assert.equal(canManageRole("Founder", "Editor"), true);
  assert.equal(canManageRole("Admin", "Editor"), true);
  assert.equal(canManageRole("Admin", "Member"), true);
  assert.equal(canManageRole("Admin", "Subscriber"), true);
});

test("safeHexColor accepts valid hex and falls back on CSS injection", () => {
  assert.equal(safeHexColor("#EA580C", "#000000"), "#EA580C");
  assert.equal(safeHexColor("#fff", "#000000"), "#fff");
  assert.equal(safeHexColor("red; background:url(x)", "#000000"), "#000000");
  assert.equal(safeHexColor(null, "#EA580C"), "#EA580C");
});

import fs from "node:fs";
import path from "node:path";
import { BoundedRateLimiter, extractClientIp } from "../src/lib/security/rateLimitCore.ts";

test("BoundedRateLimiter enforces window limits, resets after expiry, and evicts oldest keys", () => {
  const limiter = new BoundedRateLimiter(2);
  const t0 = 1_000_000;

  assert.equal(limiter.check("contact:1.2.3.4:a@b.com", 2, 10_000, t0).allowed, true);
  assert.equal(limiter.check("contact:1.2.3.4:a@b.com", 2, 10_000, t0 + 1000).remaining, 0);
  const blocked = limiter.check("contact:1.2.3.4:a@b.com", 2, 10_000, t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.resetAt, t0 + 10_000);

  // Resets after sliding window expires
  assert.equal(limiter.check("contact:1.2.3.4:a@b.com", 2, 10_000, t0 + 11_001).allowed, true);

  // Evicts oldest key when maxKeys (2) is exceeded
  limiter.check("k2", 1, 10_000, t0 + 11_002);
  limiter.check("k3", 1, 10_000, t0 + 11_003); // evicts first key
  assert.equal(limiter.check("contact:1.2.3.4:a@b.com", 2, 10_000, t0 + 11_004).remaining, 1);
});

test("extractClientIp prefers x-real-ip, parses first x-forwarded-for, and bounds length", () => {
  const makeHeaders = (map) => ({ get: (k) => map[k.toLowerCase()] ?? null });
  assert.equal(extractClientIp(makeHeaders({ "x-real-ip": "203.0.113.10", "x-forwarded-for": "1.1.1.1, 2.2.2.2" })), "203.0.113.10");
  assert.equal(extractClientIp(makeHeaders({ "x-forwarded-for": "198.51.100.5, 10.0.0.1" })), "198.51.100.5");
  assert.equal(extractClientIp(makeHeaders({ "x-real-ip": "x".repeat(200) })), "unknown");
  assert.equal(extractClientIp(makeHeaders({})), "unknown");
});

test("publicContent cached queries restrict articles and magazines to Published status", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/lib/queries/publicContent.ts"), "utf8");
  const articleQueries = src.match(/\.from\("articles"\)/g) || [];
  const publishedFilters = src.match(/\.eq\("status", "Published"\)/g) || [];
  assert.ok(articleQueries.length >= 6, `Expected >=6 articles queries, got ${articleQueries.length}`);
  assert.equal(
    publishedFilters.length,
    articleQueries.length,
    "Every .from('articles') query in publicContent.ts must filter .eq('status', 'Published')"
  );

  const magQueries = src.match(/\.from\("magazine_issues"\)/g) || [];
  const magFilters = src.match(/\.in\("status", \["published", "Published"\]\)/g) || [];
  assert.equal(magFilters.length, magQueries.length);
});

test("public mutation modules wire revalidateTag via revalidatePublic helper", () => {
  const files = [
    "src/lib/actions/articleActions.ts",
    "src/lib/actions/articleWorkflowActions.ts",
    "src/lib/actions/workflowActions.ts",
    "src/lib/actions/homepageCmsActions.ts",
    "src/lib/actions/categoryActions.ts",
    "src/lib/actions/globalSettingsActions.ts",
    "src/lib/actions/magazineActions.ts",
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    const hasCall =
      /\binvalidateArticleCaches\s*\(/.test(src) || /\binvalidatePublicContent\s*\(/.test(src);
    assert.equal(hasCall, true, `${rel} must invoke invalidateArticleCaches or invalidatePublicContent`);
  }
});
