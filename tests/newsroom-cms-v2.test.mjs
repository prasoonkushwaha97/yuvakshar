import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ADMIN_TRANSLATIONS,
  adminT,
  getAdminGreetingKey,
  formatAdminDateTime,
} from "../src/lib/admin/i18n.ts";

test("bilingual CMS dictionary has complete key parity between hi and en", () => {
  const hiKeys = Object.keys(ADMIN_TRANSLATIONS.hi).sort();
  const enKeys = Object.keys(ADMIN_TRANSLATIONS.en).sort();
  assert.deepEqual(hiKeys, enKeys);
  assert.ok(hiKeys.length >= 120, `Expected comprehensive dictionary, got ${hiKeys.length} keys`);
  for (const k of hiKeys) {
    assert.ok(ADMIN_TRANSLATIONS.hi[k].trim().length > 0, `Empty hi translation for ${k}`);
    assert.ok(ADMIN_TRANSLATIONS.en[k].trim().length > 0, `Empty en translation for ${k}`);
  }
  assert.equal(adminT("hi", "role.Founder"), "संस्थापक");
  assert.equal(adminT("en", "role.Founder"), "Founder");
});

test("IST timezone greeting and formatting helpers operate deterministically in Asia/Kolkata", () => {
  // 03:30 UTC == 09:00 IST -> morning
  assert.equal(getAdminGreetingKey(new Date("2026-12-27T03:30:00Z")), "dashboard.greetingMorning");
  // 08:00 UTC == 13:30 IST -> afternoon
  assert.equal(getAdminGreetingKey(new Date("2026-12-27T08:00:00Z")), "dashboard.greetingAfternoon");
  // 13:30 UTC == 19:00 IST -> evening
  assert.equal(getAdminGreetingKey(new Date("2026-12-27T13:30:00Z")), "dashboard.greetingEvening");
  // 19:00 UTC == 00:30 IST -> night
  assert.equal(getAdminGreetingKey(new Date("2026-12-27T19:00:00Z")), "dashboard.greetingNight");

  const formatted = formatAdminDateTime("2026-12-27T03:30:00Z", "en");
  assert.match(formatted, /9:00|09:00/);
});

test("centralized adminNav config enforces simplified 10-item sidebar (incl. standalone Ad Center) and maps every link & shortcut to real routes", () => {
  const navSrc = fs.readFileSync(path.resolve("src/config/adminNav.ts"), "utf8");
  const primarySection = navSrc.split("export const ADMIN_COMMAND_SHORTCUTS")[0];
  const primaryHrefs = [...primarySection.matchAll(/href:\s*"(\/admin[^"]*)"/g)].map((m) => m[1]);
  assert.equal(primaryHrefs.length, 10, `Expected exact 10 primary sidebar items, found ${primaryHrefs.length}: ${primaryHrefs.join(", ")}`);
  assert.equal(new Set(primaryHrefs).size, primaryHrefs.length, "Duplicate primary href found in adminNav.ts");

  const shortcutSection = navSrc.split("export const ADMIN_COMMAND_SHORTCUTS")[1]?.split("export const ADMIN_SECONDARY_BREADCRUMBS")[0] || "";
  const shortcutHrefs = [...shortcutSection.matchAll(/href:\s*"(\/admin[^"]*)"/g)].map((m) => m[1]);
  assert.ok(shortcutHrefs.length >= 10, `Expected secondary ⌘K shortcuts, found ${shortcutHrefs.length}`);

  for (const href of [...primaryHrefs, ...shortcutHrefs]) {
    const rel = href === "/admin" ? "" : href.replace(/^\/admin\//, "");
    const pagePath = path.resolve("src/app/admin", rel, "page.tsx");
    assert.ok(fs.existsSync(pagePath), `Nav link ${href} is missing page file ${pagePath}`);
  }
});

test("CMS 2.1 rebuilt legacy pages remove window.confirm/alert/reload and fix live DB column mismatches", () => {
  const navPage = fs.readFileSync(path.resolve("src/app/admin/cms/navigation/page.tsx"), "utf8");
  const adsPage = fs.readFileSync(path.resolve("src/app/admin/cms/ads/page.tsx"), "utf8");
  const adsClient = fs.readFileSync(path.resolve("src/components/ads/AdManagementClient.tsx"), "utf8");
  const catMgr = fs.readFileSync(path.resolve("src/components/founder/categories/CategoryManager.tsx"), "utf8");
  const usersPage = fs.readFileSync(path.resolve("src/app/admin/users/page.tsx"), "utf8");
  const bannersPage = fs.readFileSync(path.resolve("src/app/admin/media/banners/page.tsx"), "utf8");

  assert.doesNotMatch(navPage, /\.location\b/);
  assert.match(navPage, /\.slug\b/);
  assert.match(adsPage, /AdManagementClient/);
  assert.match(adsClient, /getAdManagerV2State/);
  assert.doesNotMatch(adsPage, /ad\.location|ad\.image_url|ad\.title\b/);
  assert.doesNotMatch(adsClient, /ad\.location|ad\.image_url|ad\.title\b/);

  for (const [name, src] of [
    ["navigation", navPage],
    ["categories", catMgr],
    ["users", usersPage],
    ["banners", bannersPage],
  ]) {
    assert.doesNotMatch(src, /\bconfirm\(/, `${name} should use AdminConfirmDialog instead of confirm()`);
    assert.doesNotMatch(src, /\balert\(/, `${name} should use toast instead of alert()`);
    assert.doesNotMatch(src, /window\.location\.reload\(/, `${name} should refresh state instead of reloading`);
  }
});

test("every privileged /admin subtree has a server-side fail-closed layout guard", () => {
  const guarded = [
    "src/app/admin/users/layout.tsx",
    "src/app/admin/contact-messages/layout.tsx",
    "src/app/admin/community/layout.tsx",
    "src/app/admin/cms/layout.tsx",
    "src/app/admin/audit-logs/layout.tsx",
    "src/app/admin/media/banners/layout.tsx",
  ];
  for (const rel of guarded) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    assert.match(src, /requireAdminRoles\(/, `${rel} must invoke requireAdminRoles`);
    assert.doesNotMatch(src, /"use client"/, `${rel} must remain a Server Component`);
  }
});

test("governanceAuditActions writes to verified live governance_audit_logs schema and redacts secrets", () => {
  const src = fs.readFileSync(path.resolve("src/lib/actions/governanceAuditActions.ts"), "utf8");
  assert.match(src, /actor_id:\s*user\.id/);
  assert.match(src, /action_type:/);
  assert.match(src, /details:\s*safeDetails/);
  assert.doesNotMatch(src, /performed_by:\s*user\.id/);
  assert.match(src, /REDACTED_KEYS/);
});

test("contact_messages actions and UI respect live DB CHECK constraint and drop stale submissions fallback", () => {
  const actionsSrc = fs.readFileSync(path.resolve("src/lib/actions/contactActions.ts"), "utf8");
  const uiSrc = fs.readFileSync(path.resolve("src/app/admin/contact-messages/page.tsx"), "utf8");

  assert.match(actionsSrc, /read:\s*"Open"/);
  assert.match(actionsSrc, /\.not\("category",\s*"like",\s*"chaupal:%"\)/);
  assert.doesNotMatch(uiSrc, /submissions\s*&&|submissions\.map|useCms/);
  assert.doesNotMatch(uiSrc, /console\.log\(/);
  assert.doesNotMatch(uiSrc, /\|\|\s*"Founder"/);
});

test("AdminChaupalDashboard eliminates window.prompt and wires real reversible moderation", () => {
  const uiSrc = fs.readFileSync(path.resolve("src/components/admin/AdminChaupalDashboard.tsx"), "utf8");
  assert.doesNotMatch(uiSrc, /window\.prompt\(/);
  assert.match(uiSrc, /toggleChaupalPostModeration/);
  assert.match(uiSrc, /getChaupalModerationOverview/);
});

test("migration 059 and rollback are strictly non-destructive and restore prior policies", () => {
  const sql = fs.readFileSync(
    path.resolve("supabase/migrations/20261227130000_059_cms_v2_realtime_and_rls_hardening.sql"),
    "utf8"
  );
  const sqlNoComments = sql.replace(/--.*$/gm, "");
  const rollback = fs.readFileSync(
    path.resolve("supabase/rollbacks/20261227130000_059_rollback.sql"),
    "utf8"
  );
  assert.doesNotMatch(sqlNoComments, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sqlNoComments, /\bTRUNCATE\b/i);
  assert.doesNotMatch(sqlNoComments, /idx_governance_audit_logs_created/, "Avoid duplicate index on prod");
  assert.match(sql, /auth_has_any_role\(ARRAY\['founder', 'admin'\]\)/);
  assert.match(sql, /supabase_realtime/);

  // Rollback must restore ALL 6 replaced/dropped production RLS policies
  assert.match(rollback, /Allow admin all access to audit_logs/);
  assert.match(rollback, /Allow admin all access to security_events/);
  assert.match(rollback, /Allow admin all access to analytics_events/);
  assert.match(rollback, /Contact messages manageable by staff/);
  assert.match(rollback, /Public can read site settings/);
  assert.match(rollback, /Site settings are viewable by everyone/);
  assert.match(rollback, /DROP INDEX IF EXISTS public\.idx_articles_status_updated_at/);
  assert.match(rollback, /ALTER PUBLICATION supabase_realtime DROP TABLE/);
});

test("workflowActions matches articleActions Editor publishing boundaries without expanding authority", () => {
  const wfSrc = fs.readFileSync(path.resolve("src/lib/actions/workflowActions.ts"), "utf8");
  assert.match(wfSrc, /article\.author_id !== authData\.user\.id/);
  assert.match(wfSrc, /old_status === ArticleStatus\.Published \|\|\s*old_status === ArticleStatus\.Archived/);
  assert.match(wfSrc, /new_status === ArticleStatus\.Archived/);
});

test("scheduled article publisher is wired into active daily Vercel Cron with fail-closed timingSafeEqual auth", () => {
  const magCron = fs.readFileSync(path.resolve("src/app/api/magazine/publish-scheduled/route.ts"), "utf8");
  const artCron = fs.readFileSync(path.resolve("src/app/api/articles/publish-scheduled/route.ts"), "utf8");
  const vercelJson = fs.readFileSync(path.resolve("vercel.json"), "utf8");

  assert.match(vercelJson, /\/api\/magazine\/publish-scheduled/);
  assert.match(magCron, /publishDueScheduledArticles/);
  assert.match(magCron, /timingSafeEqual/);
  assert.match(artCron, /publishDueScheduledArticles/);
  assert.match(artCron, /timingSafeEqual/);
});

test("migration 060 enables cost-free 1-minute pg_cron publishing with locked-down EXECUTE and safe rollback", () => {
  const sql = fs.readFileSync(
    path.resolve("supabase/migrations/20261227140000_060_pg_cron_scheduled_publishing.sql"),
    "utf8"
  );
  const rollback = fs.readFileSync(
    path.resolve("supabase/rollbacks/20261227140000_060_rollback.sql"),
    "utf8"
  );
  assert.match(sql, /CREATE EXTENSION IF NOT EXISTS pg_cron/);
  assert.match(sql, /FOR UPDATE SKIP LOCKED/);
  assert.match(sql, /SET search_path = public/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.publish_due_scheduled_articles\(\) FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /'\* \* \* \* \*'/);
  assert.match(rollback, /cron\.unschedule\('yuvakshar-publish-scheduled-articles'\)/);
  assert.match(rollback, /DROP FUNCTION IF EXISTS public\.publish_due_scheduled_articles\(\)/);
});
